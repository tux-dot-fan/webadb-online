"use client";

/**
 * AI command dialog for the Terminal app: the user describes a task in
 * natural language, an OpenAI-/Anthropic-compatible endpoint turns it into
 * an Android shell command, the user reviews/edits it in a syntax-
 * highlighted CodeEditor and confirms before it is sent to the PTY.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CodeEditor } from "@/components/CodeEditor";
import { useI18n } from "@/lib/i18n/provider";
import {
  CUSTOM_PROVIDER_PREFIX,
  DEFAULT_SHELL_AI_CONFIG,
  SHELL_AI_PRESETS,
  generateShellCommand,
  getShellAiPreset,
  isCustomProviderId,
  loadShellAiConfig,
  saveShellAiConfig,
  type CustomShellAiProvider,
  type ShellAiConfig,
  type ShellAiProtocol,
} from "@/lib/shell-ai";
import {
  appendAiTurn,
  clearAiConversation,
  loadAiConversation,
  saveAiConversation,
  updateAiTurnOutput,
  type AiConversationState,
} from "@/lib/shell-ai-conversation";

const LOCK_STORAGE_KEY = "webadb.online:shell-ai-lock";

interface Props {
  onClose(): void;
  /** Send the confirmed command to the terminal PTY. */
  onRun(command: string, onOutput?: (output: string) => void): void;
}

function loadLocked(): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    return localStorage.getItem(LOCK_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function saveLocked(locked: boolean): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(LOCK_STORAGE_KEY, locked ? "1" : "0");
  } catch {
    // ignore
  }
}

export function AiCommandDialog({ onClose, onRun }: Props) {
  const { t } = useI18n();
  const [prompt, setPrompt] = useState("");
  const [command, setCommand] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [locked, setLocked] = useState<boolean>(() => loadLocked());
  const [showSettings, setShowSettings] = useState(false);
  const [config, setConfig] = useState<ShellAiConfig>(() => loadShellAiConfig());
  const [conversation, setConversation] = useState<AiConversationState>(() =>
    loadAiConversation(),
  );
  const abortRef = useRef<AbortController | null>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  const continuous = conversation.continuous;
  const includeOutput = conversation.includeOutput;
  const turns = conversation.turns;
  const activeCustom =
    isCustomProviderId(config.provider)
      ? config.customProviders.find(
          (p) => `${CUSTOM_PROVIDER_PREFIX}${p.id}` === config.provider,
        )
      : undefined;
  const activePreset = isCustomProviderId(config.provider)
    ? undefined
    : getShellAiPreset(config.provider);
  const keyOptional = isCustomProviderId(config.provider)
    ? true
    : !activePreset?.needsKey;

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

  const updateConversation = (next: AiConversationState) => {
    setConversation(next);
    saveAiConversation(next);
  };

  const toggleLocked = () => {
    setLocked((prev) => {
      const next = !prev;
      saveLocked(next);
      return next;
    });
  };

  const pickProvider = (id: string) => {
    if (isCustomProviderId(id)) {
      const entry = config.customProviders.find(
        (p) => `${CUSTOM_PROVIDER_PREFIX}${p.id}` === id,
      );
      if (!entry) return;
      updateConfig({
        ...config,
        provider: id,
        protocol: entry.protocol,
        endpoint: entry.endpoint,
        model: entry.model,
        apiKey: entry.apiKey,
      });
      return;
    }
    const preset = getShellAiPreset(id);
    if (!preset) return;
    updateConfig({
      ...config,
      provider: id,
      protocol: preset.protocol,
      endpoint: preset.endpoint,
      model: preset.model,
      apiKey: id === "pollinations" ? "" : config.apiKey,
    });
  };

  const updateActiveCustom = (patch: Partial<CustomShellAiProvider>) => {
    if (!activeCustom) return;
    const customProviders = config.customProviders.map((p) =>
      p.id === activeCustom.id ? { ...p, ...patch } : p,
    );
    updateConfig({
      ...config,
      customProviders,
      ...(patch.protocol !== undefined ? { protocol: patch.protocol } : {}),
      ...(patch.endpoint !== undefined ? { endpoint: patch.endpoint } : {}),
      ...(patch.model !== undefined ? { model: patch.model } : {}),
      ...(patch.apiKey !== undefined ? { apiKey: patch.apiKey } : {}),
    });
  };

  const addCustomProvider = (protocol: ShellAiProtocol) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entry: CustomShellAiProvider = {
      id,
      label: protocol === "anthropic" ? "Anthropic-compatible" : "OpenAI-compatible",
      protocol,
      endpoint: "",
      model: "",
      apiKey: "",
    };
    updateConfig({
      ...config,
      provider: `${CUSTOM_PROVIDER_PREFIX}${id}`,
      protocol,
      endpoint: "",
      model: "",
      apiKey: "",
      customProviders: [...config.customProviders, entry],
    });
  };

  const removeActiveCustom = () => {
    if (!activeCustom) return;
    const customProviders = config.customProviders.filter((p) => p.id !== activeCustom.id);
    updateConfig({
      ...DEFAULT_SHELL_AI_CONFIG,
      apiKey: "",
      customProviders,
    });
  };

  const generate = async () => {
    if (loading) return;
    if (!prompt.trim()) {
      setError(t("Please describe what you want to do first."));
      return;
    }
    setError(null);
    setSent(false);
    setLoading(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await generateShellCommand(prompt, config, controller.signal, {
        history: continuous ? turns : undefined,
        includeOutput: continuous && includeOutput,
      });
      if (controller.signal.aborted) return;
      setCommand(result);
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const runCommand = () => {
    if (!command.trim()) return;
    const turnId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (continuous) {
      const next = appendAiTurn({
        id: turnId,
        prompt: prompt.trim(),
        command,
        createdAt: Date.now(),
      });
      setConversation(next);
    }
    const shouldCapture = continuous && includeOutput;
    onRun(
      command,
      shouldCapture
        ? (output: string) => {
            const next = updateAiTurnOutput(turnId, output);
            setConversation(next);
          }
        : undefined,
    );
    if (locked) {
      setSent(true);
    } else {
      onClose();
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
            className={"ai-cmd-lock" + (locked ? " active" : "")}
            onClick={toggleLocked}
            aria-pressed={locked}
            title={locked ? t("Window stays open after running") : t("Keep window open after running")}
            aria-label={t("Keep window open after running")}
          >
            {locked ? (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="5" y="10.5" width="14" height="10" rx="2" />
                <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="5" y="10.5" width="14" height="10" rx="2" />
                <path d="M8 10.5V7.5a4 4 0 0 1 7.2-2.4" />
              </svg>
            )}
          </button>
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
            onChange={(e) => {
              setPrompt(e.target.value);
              setSent(false);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void generate();
              }
            }}
          />

          <div className="ai-cmd-checks">
            <label className="ai-cmd-check">
              <input
                type="checkbox"
                checked={continuous}
                onChange={(e) => {
                  const next = { ...conversation, continuous: e.target.checked };
                  if (!e.target.checked) next.includeOutput = false;
                  updateConversation(next);
                }}
              />
              <span>{t("Continue conversation")}</span>
            </label>
            <label className="ai-cmd-check" title={t("Include terminal output in the conversation context")}>
              <input
                type="checkbox"
                checked={continuous && includeOutput}
                disabled={!continuous}
                onChange={(e) =>
                  updateConversation({ ...conversation, includeOutput: e.target.checked })
                }
              />
              <span>{t("Include command output")}</span>
            </label>
            {continuous && turns.length > 0 && (
              <button
                type="button"
                className="ghost tiny ai-cmd-clear"
                onClick={() => updateConversation(clearAiConversation())}
              >
                {t("Clear context ({0})", { 0: turns.length })}
              </button>
            )}
          </div>

          <div className="ai-cmd-actions">
            <button
              type="button"
              className="primary ai-cmd-generate"
              onClick={() => void generate()}
              disabled={loading}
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
                <select value={config.provider} onChange={(e) => pickProvider(e.target.value)}>
                  <optgroup label={t("Built-in providers")}>
                    {SHELL_AI_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </optgroup>
                  {config.customProviders.length > 0 && (
                    <optgroup label={t("Custom endpoints")}>
                      {config.customProviders.map((custom) => (
                        <option
                          key={custom.id}
                          value={`${CUSTOM_PROVIDER_PREFIX}${custom.id}`}
                        >
                          {custom.label || t("Custom endpoint")}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </label>

              {activeCustom && (
                <>
                  <label className="ai-cmd-field">
                    <span>{t("Name")}</span>
                    <input
                      value={activeCustom.label}
                      onChange={(e) => updateActiveCustom({ label: e.target.value })}
                      placeholder={t("My endpoint")}
                    />
                  </label>
                  <label className="ai-cmd-field">
                    <span>{t("API format")}</span>
                    <select
                      value={activeCustom.protocol}
                      onChange={(e) =>
                        updateActiveCustom({ protocol: e.target.value as ShellAiProtocol })
                      }
                    >
                      <option value="openai">{t("OpenAI-compatible")}</option>
                      <option value="anthropic">{t("Anthropic-compatible")}</option>
                    </select>
                  </label>
                </>
              )}

              <label className="ai-cmd-field">
                <span>{t("Endpoint")}</span>
                <input
                  value={config.endpoint}
                  spellCheck={false}
                  placeholder={
                    activeCustom ? "https://example.com/v1/chat/completions" : DEFAULT_SHELL_AI_CONFIG.endpoint
                  }
                  onChange={(e) => {
                    if (activeCustom) updateActiveCustom({ endpoint: e.target.value });
                    else updateConfig({ ...config, endpoint: e.target.value });
                  }}
                />
              </label>
              <label className="ai-cmd-field">
                <span>{t("Model")}</span>
                <input
                  value={config.model}
                  spellCheck={false}
                  placeholder={activePreset?.model || "gpt-4o-mini"}
                  onChange={(e) => {
                    if (activeCustom) updateActiveCustom({ model: e.target.value });
                    else updateConfig({ ...config, model: e.target.value });
                  }}
                />
              </label>
              <label className="ai-cmd-field">
                <span>{t("API key")}</span>
                <input
                  type="password"
                  value={config.apiKey}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={keyOptional ? t("Optional") : "sk-…"}
                  onChange={(e) => {
                    if (activeCustom) updateActiveCustom({ apiKey: e.target.value });
                    else updateConfig({ ...config, apiKey: e.target.value });
                  }}
                />
              </label>

              <div className="ai-cmd-custom-actions">
                <button
                  type="button"
                  className="ghost tiny"
                  onClick={() => addCustomProvider("openai")}
                >
                  + {t("OpenAI-compatible")}
                </button>
                <button
                  type="button"
                  className="ghost tiny"
                  onClick={() => addCustomProvider("anthropic")}
                >
                  + {t("Anthropic-compatible")}
                </button>
                {activeCustom && (
                  <button
                    type="button"
                    className="ghost tiny ai-cmd-remove-custom"
                    onClick={removeActiveCustom}
                  >
                    {t("Remove")}
                  </button>
                )}
              </div>

              <p className="ai-cmd-hint">
                {t("The key is stored only in this browser. Requests go directly from your browser to the endpoint above.")}
              </p>
            </div>
          )}

          {error && <div className="ai-cmd-error" role="alert">{error}</div>}

          {!command && !error && !loading && (
            <div className="ai-cmd-empty">
              <p>{t("Describe a task and AI will draft a shell command for you to review.")}</p>
              <p>{t("Nothing is executed until you click “Run in shell”.")}</p>
            </div>
          )}

          {command && (
            <div className="ai-cmd-result">
              <div className="ai-cmd-result-head">
                <span>{t("Review the command before running it.")}</span>
              </div>
              <CodeEditor
                value={command}
                onChange={(value) => {
                  setCommand(value);
                  setSent(false);
                }}
                lang="shell"
                rows={Math.min(10, Math.max(3, command.split("\n").length))}
                ariaLabel={t("Generated shell command")}
              />
              {sent && (
                <div className="ai-cmd-sent" role="status">
                  {t("Sent to shell.")}
                </div>
              )}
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
                  onClick={runCommand}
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
