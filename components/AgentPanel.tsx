"use client";

/**
 * Agent app: a dedicated robot-icon workspace that combines
 *   • an Agent chat column (multi-turn, tools: shell + screenshot),
 *   • a live device mirror (ScreencastPanel), and
 *   • an interactive terminal pane showing exactly what the agent runs.
 *
 * Default transport is the hosted credit-based model (/api/agent).
 * Users can switch to their own OpenAI-/Anthropic-compatible key.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AppProps } from "@/lib/app-registry";
import { ShellPanel, type ShellPanelHandle } from "@/components/ShellPanel";
import { ScreencastPanel } from "@/components/ScreencastPanel";
import { useI18n } from "@/lib/i18n/provider";
import { agentApiUrl } from "@/lib/agent-api";
import {
  CUSTOM_PROVIDER_PREFIX,
  DEFAULT_SHELL_AI_CONFIG,
  SHELL_AI_PRESETS,
  getShellAiPreset,
  isCustomProviderId,
  loadShellAiConfig,
  saveShellAiConfig,
  type CustomShellAiProvider,
  type ShellAiConfig,
  type ShellAiProtocol,
} from "@/lib/shell-ai";
import {
  AgentError,
  getAgentClientId,
  runAgentTurn,
  type AgentToolCall,
  type AgentTranscriptItem,
} from "@/lib/shell-agent";

const OWN_KEY_STORAGE = "webadb.online:agent-use-own-key";

function loadOwnKey(): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    return localStorage.getItem(OWN_KEY_STORAGE) === "1";
  } catch {
    return false;
  }
}

function saveOwnKey(value: boolean): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(OWN_KEY_STORAGE, value ? "1" : "0");
  } catch {
    // ignore
  }
}

export function AgentPanel({ session }: AppProps) {
  const { t } = useI18n();
  const shellRef = useRef<ShellPanelHandle>(null);
  const abortRef = useRef<AbortController | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const [transcript, setTranscript] = useState<AgentTranscriptItem[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useOwnKey, setUseOwnKey] = useState<boolean>(() => loadOwnKey());
  const [config, setConfig] = useState<ShellAiConfig>(() => loadShellAiConfig());
  const [showSettings, setShowSettings] = useState(false);
  const [clientId] = useState(() => getAgentClientId());
  const [credits, setCredits] = useState<number | null>(null);
  const [buyLoading, setBuyLoading] = useState(false);

  const activeCustom =
    isCustomProviderId(config.provider)
      ? config.customProviders.find(
          (p) => `${CUSTOM_PROVIDER_PREFIX}${p.id}` === config.provider,
        )
      : undefined;
  const activePreset = isCustomProviderId(config.provider)
    ? undefined
    : getShellAiPreset(config.provider);

  const refreshCredits = useCallback(async () => {
    if (!clientId || useOwnKey) return;
    try {
      const res = await fetch(agentApiUrl(`/api/agent/credits?clientId=${encodeURIComponent(clientId)}`));
      if (!res.ok) {
        setCredits(null);
        return;
      }
      const data = (await res.json()) as { credits?: number };
      if (typeof data.credits === "number") setCredits(data.credits);
    } catch {
      setCredits(null);
    }
  }, [clientId, useOwnKey]);

  useEffect(() => {
    void refreshCredits();
    const onFocus = () => void refreshCredits();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshCredits]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ block: "end" });
  }, [transcript, loading]);

  const updateConfig = (next: ShellAiConfig) => {
    setConfig(next);
    saveShellAiConfig(next);
  };

  const toggleOwnKey = (value: boolean) => {
    setUseOwnKey(value);
    saveOwnKey(value);
    setError(null);
    if (!value) void refreshCredits();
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
    updateConfig({
      ...DEFAULT_SHELL_AI_CONFIG,
      customProviders: config.customProviders.filter((p) => p.id !== activeCustom.id),
    });
  };

  const buyCredits = async () => {
    if (buyLoading) return;
    setBuyLoading(true);
    setError(null);
    try {
      const res = await fetch(agentApiUrl("/api/agent/checkout"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: { message?: string };
      };
      if (!res.ok || !data.url) {
        setError(data.error?.message || "Payments are not configured yet.");
        return;
      }
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError(`Could not start checkout: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBuyLoading(false);
    }
  };

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    const shell = shellRef.current;
    if (!shell) {
      setError(t("Terminal is still starting, please try again in a moment."));
      return;
    }
    if (!useOwnKey && credits !== null && credits <= 0) {
      setError(t("No credits left. Buy credits or switch to your own API key."));
      return;
    }
    setError(null);
    setInput("");
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const finalTranscript = await runAgentTurn({
        mode: useOwnKey ? "byok" : "hosted",
        clientId,
        config,
        transcript,
        userText: text,
        shell: (cmd) => shell.executeCommand(cmd),
        screenshot: () => shell.captureScreenshot(),
        onUpdate: ({ transcript: next }) => setTranscript(next),
        onCredits: (value) => setCredits(value),
        signal: controller.signal,
      });
      setTranscript(finalTranscript);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        // user pressed Stop
      } else if (e instanceof AgentError) {
        if (e.code === "NO_CREDITS") setCredits(0);
        setError(e.message);
      } else {
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  const clear = () => {
    abortRef.current?.abort();
    setTranscript([]);
    setError(null);
  };

  const callById = useMemo(() => {
    const map = new Map<string, AgentToolCall>();
    for (const item of transcript) {
      for (const call of item.toolCalls ?? []) map.set(call.id, call);
    }
    return map;
  }, [transcript]);

  return (
    <div className="panel agent-panel">
      <aside className="agent-chat">
        <div className="agent-chat-head">
          <span className="agent-chat-title">🤖 {t("Agent")}</span>
          {!useOwnKey && (
            <span className="agent-credits" title={t("Hosted model credits")}>
              {credits === null ? "—" : credits} {t("credits")}
            </span>
          )}
          {useOwnKey && <span className="agent-credits own">{t("Your API key")}</span>}
          <span className="agent-chat-spacer" />
          <button
            type="button"
            className="ghost tiny"
            onClick={() => setShowSettings((v) => !v)}
            title={t("AI settings")}
            aria-expanded={showSettings}
          >
            ⚙
          </button>
          <button
            type="button"
            className="ghost tiny"
            onClick={clear}
            disabled={transcript.length === 0 && !loading}
            title={t("Clear conversation")}
          >
            🧹
          </button>
        </div>

        {showSettings && (
          <div className="agent-settings">
            <div className="agent-billing-toggle">
              <label className="ai-cmd-check">
                <input
                  type="radio"
                  name="agent-billing"
                  checked={!useOwnKey}
                  onChange={() => toggleOwnKey(false)}
                />
                <span>{t("Hosted model")}</span>
              </label>
              <label className="ai-cmd-check">
                <input
                  type="radio"
                  name="agent-billing"
                  checked={useOwnKey}
                  onChange={() => toggleOwnKey(true)}
                />
                <span>{t("My own API key")}</span>
              </label>
            </div>
            {!useOwnKey ? (
              <div className="agent-hosted-box">
                <p className="ai-cmd-hint">
                  {t("New users get 3 free credits (3 messages). Each message uses one credit, including all tool steps in that turn.")}
                </p>
                <div className="agent-credit-actions">
                  <span className="agent-credits">{credits === null ? "—" : credits} {t("credits")}</span>
                  <button type="button" className="primary tiny" onClick={() => void buyCredits()} disabled={buyLoading}>
                    {buyLoading ? t("Starting…") : t("Buy credits")}
                  </button>
                  <button type="button" className="ghost tiny" onClick={() => void refreshCredits()}>
                    {t("Refresh")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="agent-provider-settings">
                <label className="ai-cmd-field">
                  <span>{t("Provider")}</span>
                  <select value={config.provider} onChange={(e) => pickProvider(e.target.value)}>
                    <optgroup label={t("Built-in providers")}>
                      {SHELL_AI_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id}>{preset.label}</option>
                      ))}
                    </optgroup>
                    {config.customProviders.length > 0 && (
                      <optgroup label={t("Custom endpoints")}>
                        {config.customProviders.map((custom) => (
                          <option key={custom.id} value={`${CUSTOM_PROVIDER_PREFIX}${custom.id}`}>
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
                      <input value={activeCustom.label} onChange={(e) => updateActiveCustom({ label: e.target.value })} />
                    </label>
                    <label className="ai-cmd-field">
                      <span>{t("API format")}</span>
                      <select value={activeCustom.protocol} onChange={(e) => updateActiveCustom({ protocol: e.target.value as ShellAiProtocol })}>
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
                    placeholder={activeCustom ? "https://example.com/v1/chat/completions" : DEFAULT_SHELL_AI_CONFIG.endpoint}
                    onChange={(e) => activeCustom ? updateActiveCustom({ endpoint: e.target.value }) : updateConfig({ ...config, endpoint: e.target.value })}
                  />
                </label>
                <label className="ai-cmd-field">
                  <span>{t("Model")}</span>
                  <input
                    value={config.model}
                    spellCheck={false}
                    placeholder={activePreset?.model || "gpt-4o-mini"}
                    onChange={(e) => activeCustom ? updateActiveCustom({ model: e.target.value }) : updateConfig({ ...config, model: e.target.value })}
                  />
                </label>
                <label className="ai-cmd-field">
                  <span>{t("API key")}</span>
                  <input
                    type="password"
                    value={config.apiKey}
                    spellCheck={false}
                    autoComplete="off"
                    placeholder={activePreset?.needsKey === false || activeCustom ? t("Optional") : "sk-…"}
                    onChange={(e) => activeCustom ? updateActiveCustom({ apiKey: e.target.value }) : updateConfig({ ...config, apiKey: e.target.value })}
                  />
                </label>
                <div className="ai-cmd-custom-actions">
                  <button type="button" className="ghost tiny" onClick={() => addCustomProvider("openai")}>+ {t("OpenAI-compatible")}</button>
                  <button type="button" className="ghost tiny" onClick={() => addCustomProvider("anthropic")}>+ {t("Anthropic-compatible")}</button>
                  {activeCustom && (
                    <button type="button" className="ghost tiny ai-cmd-remove-custom" onClick={removeActiveCustom}>{t("Remove")}</button>
                  )}
                </div>
                <p className="ai-cmd-hint">
                  {t("The key is stored only in this browser. Requests go directly from your browser to the endpoint above.")}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="agent-messages">
          {transcript.length === 0 && (
            <div className="agent-empty">
              <div className="agent-empty-icon" aria-hidden="true">🤖</div>
              <p>{t("Ask the Agent to inspect or operate the phone. It can run shell commands in the terminal and take screenshots.")}</p>
              <p className="ai-cmd-hint">{t("Commands run automatically in the terminal below. You can watch the phone and the terminal at the same time.")}</p>
            </div>
          )}
          {transcript.map((item, index) => {
            if (item.role === "user") {
              return (
                <div key={index} className="agent-msg agent-msg-user">
                  <div className="agent-msg-role">{t("You")}</div>
                  <div className="agent-bubble">
                    {item.text && <div className="agent-text">{item.text}</div>}
                    {item.images?.map((src, i) => (
                      <img key={i} className="agent-thumb" src={src} alt="" />
                    ))}
                  </div>
                </div>
              );
            }
            if (item.role === "assistant") {
              return (
                <div key={index} className="agent-msg agent-msg-assistant">
                  <div className="agent-msg-role">🤖 {t("Agent")}</div>
                  {item.text && <div className="agent-bubble"><div className="agent-text">{item.text}</div></div>}
                  {item.toolCalls && item.toolCalls.length > 0 && (
                    <div className="agent-tool-intents">
                      {item.toolCalls.map((call) => (
                        <span key={call.id} className="agent-tool-chip">
                          {call.name === "shell" ? "💻" : "📷"} {call.name}
                          {call.name === "shell" && typeof call.arguments.command === "string"
                            ? `: ${call.arguments.command}`
                            : ""}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            }
            // tool result
            const call = item.toolCallId ? callById.get(item.toolCallId) : undefined;
            const command =
              call && call.name === "shell" && typeof call.arguments.command === "string"
                ? call.arguments.command
                : "";
            return (
              <div key={index} className="agent-tool-result">
                <div className="agent-tool-head">
                  {item.toolName === "shell" ? "💻" : "📷"} {item.toolName}
                </div>
                {command && <pre className="agent-tool-command">$ {command}</pre>}
                {item.image && (
                  <img className="agent-shot" src={item.image} alt={t("Screenshot from the device")} />
                )}
                {item.text && item.toolName !== "screenshot" && (
                  <pre className="agent-tool-output">{item.text}</pre>
                )}
              </div>
            );
          })}
          {loading && (
            <div className="agent-thinking">
              <span className="agent-spinner" aria-hidden="true" />
              {t("Agent is working…")}
            </div>
          )}
          <div ref={transcriptEndRef} />
        </div>

        {error && <div className="ai-cmd-error agent-error" role="alert">{error}</div>}

        <div className="agent-composer">
          <textarea
            className="ai-cmd-prompt agent-input"
            rows={2}
            value={input}
            placeholder={t("Ask the agent to do something on the phone…")}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <div className="agent-composer-row">
            <span className="ai-cmd-hint">
              {useOwnKey ? t("Using your API key") : credits !== null ? t("{0} credits left", { 0: credits }) : t("Hosted model")}
            </span>
            <span className="agent-chat-spacer" />
            {loading ? (
              <button type="button" className="ghost agent-stop" onClick={stop}>
                {t("Stop")}
              </button>
            ) : null}
            <button
              type="button"
              className="primary agent-send"
              disabled={loading || !input.trim()}
              onClick={() => void send()}
            >
              {t("Send")}
            </button>
          </div>
        </div>
      </aside>

      <div className="agent-stage">
        <div className="agent-screen">
          <ScreencastPanel session={session} embedded />
        </div>
        <div className="agent-shell">
          <ShellPanel ref={shellRef} session={session} hideSidebar />
        </div>
      </div>
    </div>
  );
}
