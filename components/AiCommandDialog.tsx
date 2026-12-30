"use client";

/**
 * AI command dialog for the Terminal app: the user describes a task in
 * natural language, an OpenAI-compatible endpoint turns it into an
 * Android shell command, the user reviews/edits it in a syntax-
 * highlighted CodeEditor and confirms before it is sent to the PTY.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CodeEditor } from "@/components/CodeEditor";
import { useI18n } from "@/lib/i18n/provider";
import {
  DEFAULT_SHELL_AI_CONFIG,
  SHELL_AI_PROVIDERS,
  generateShellCommand,
  loadShellAiConfig,
  saveShellAiConfig,
  type ShellAiConfig,
  type ShellAiProvider,
} from "@/lib/shell-ai";

interface Props {
  onClose(): void;
  /** Send the confirmed command to the terminal PTY. */
  onRun(command: string): void;
}

export function AiCommandDialog({ onClose, onRun }: Props) {
  const { t } = useI18n();
  const [prompt, setPrompt] = useState("");
  const [command, setCommand] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [config, setConfig] = useState<ShellAiConfig>(() => loadShellAiConfig());
  const abortRef = useRef<AbortController | null>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    promptRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        abortRef.current?.abort();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      abortRef.current?.abort();
    };
  }, [onClose]);

  const updateConfig = (next: ShellAiConfig) => {
    setConfig(next);
    saveShellAiConfig(next);
  };

  const pickProvider = (provider: ShellAiProvider) => {
    const preset = SHELL_AI_PROVIDERS[provider];
    setConfig((prev) => {
      const next: ShellAiConfig = {
        ...prev,
        provider,
        endpoint: preset.endpoint,
        model: preset.model,
        apiKey: provider === "pollinations" ? "" : prev.apiKey,
      };
      saveShellAiConfig(next);
      return next;
    });
  };

  const generate = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await generateShellCommand(prompt, config, controller.signal);
      if (controller.signal.aborted) return;
      setCommand(result);
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="modal-backdrop ai-cmd-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          abortRef.current?.abort();
          onClose();
        }
      }}
    >
      <div
        className="modal-window ai-cmd-window"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-cmd-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-titlebar">
          <span className="modal-title-icon" aria-hidden="true">✨</span>
          <span id="ai-cmd-title" className="modal-title">{t("AI command")}</span>
          <button
            type="button"
            className="window-ctrl window-ctrl-close modal-close"
            onClick={() => {
              abortRef.current?.abort();
              onClose();
            }}
            aria-label={t("Close")}
          />
        </div>

        <div className="ai-cmd-body">
          <label className="ai-cmd-label" htmlFor="ai-cmd-prompt">
            {t("What do you want to do?")}
          </label>
          <textarea
            id="ai-cmd-prompt"
            ref={promptRef}
            className="ai-cmd-prompt"
            rows={2}
            value={prompt}
            placeholder={t("e.g. Show the battery level, list third-party apps, open Wi-Fi settings…")}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void generate();
              }
            }}
          />
          <div className="ai-cmd-actions">
            <button
              type="button"
              className="primary ai-cmd-generate"
              onClick={() => void generate()}
              disabled={loading || !prompt.trim()}
            >
              {loading ? t("Generating…") : command ? t("Regenerate") : t("Generate")}
            </button>
            <span className="ai-cmd-actions-spacer" />
            <button
              type="button"
              className={"ghost tiny ai-cmd-settings-toggle" + (showSettings ? " active" : "")}
              onClick={() => setShowSettings((v) => !v)}
              aria-expanded={showSettings}
            >
              ⚙ {t("AI settings")}
            </button>
          </div>

          {showSettings && (
            <div className="ai-cmd-settings">
              <label className="ai-cmd-field">
                <span>{t("Provider")}</span>
                <select
                  value={config.provider}
                  onChange={(e) => pickProvider(e.target.value as ShellAiProvider)}
                >
                  {(Object.keys(SHELL_AI_PROVIDERS) as ShellAiProvider[]).map((id) => (
                    <option key={id} value={id}>
                      {SHELL_AI_PROVIDERS[id].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ai-cmd-field">
                <span>{t("Endpoint")}</span>
                <input
                  value={config.endpoint}
                  spellCheck={false}
                  placeholder={DEFAULT_SHELL_AI_CONFIG.endpoint}
                  onChange={(e) => updateConfig({ ...config, endpoint: e.target.value })}
                />
              </label>
              <label className="ai-cmd-field">
                <span>{t("Model")}</span>
                <input
                  value={config.model}
                  spellCheck={false}
                  placeholder="gpt-4o-mini"
                  onChange={(e) => updateConfig({ ...config, model: e.target.value })}
                />
              </label>
              <label className="ai-cmd-field">
                <span>{t("API key")}</span>
                <input
                  type="password"
                  value={config.apiKey}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={
                    config.provider === "pollinations" ? t("Not required for the free provider") : "sk-…"
                  }
                  onChange={(e) => updateConfig({ ...config, apiKey: e.target.value })}
                />
              </label>
              <p className="ai-cmd-hint">
                {t("The key is stored only in this browser. Requests go directly from your browser to the endpoint above.")}
              </p>
            </div>
          )}

          {error && <div className="ai-cmd-error" role="alert">{error}</div>}

          {command && (
            <div className="ai-cmd-result">
              <div className="ai-cmd-result-head">
                <span>{t("Review the command before running it.")}</span>
              </div>
              <CodeEditor
                value={command}
                onChange={setCommand}
                lang="shell"
                rows={Math.min(10, Math.max(3, command.split("\n").length))}
                ariaLabel={t("Generated shell command")}
              />
              <div className="ai-cmd-foot">
                <span className="ai-cmd-hint">
                  {t("Confirmed commands are sent to the terminal and executed.")}
                </span>
                <span className="ai-cmd-actions-spacer" />
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    abortRef.current?.abort();
                    onClose();
                  }}
                >
                  {t("Cancel")}
                </button>
                <button
                  type="button"
                  className="primary ai-cmd-run"
                  disabled={!command.trim() || loading}
                  onClick={() => onRun(command)}
                >
                  {t("Run in shell")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
