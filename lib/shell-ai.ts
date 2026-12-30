/**
 * Natural-language → Android shell command generator for the Terminal app.
 *
 * Static site, so the browser calls the provider's API directly. Built-in
 * presets cover popular OpenAI-compatible and Anthropic-compatible services;
 * users can also add their own endpoints (one or many) in the dialog.
 */

import type { AiConversationTurn } from "@/lib/shell-ai-conversation";

export type ShellAiProtocol = "openai" | "anthropic";

export interface ShellAiPreset {
  id: string;
  label: string;
  protocol: ShellAiProtocol;
  endpoint: string;
  model: string;
  needsKey: boolean;
}

export const SHELL_AI_PRESETS: ShellAiPreset[] = [
  {
    id: "pollinations",
    label: "Pollinations (free)",
    protocol: "openai",
    endpoint: "https://text.pollinations.ai/openai",
    model: "openai-fast",
    needsKey: false,
  },
  {
    id: "openai",
    label: "OpenAI",
    protocol: "openai",
    endpoint: "https://api.openai.com/v1/chat/completions",
    model: "gpt-4o-mini",
    needsKey: true,
  },
  {
    id: "anthropic",
    label: "Anthropic (Claude)",
    protocol: "anthropic",
    endpoint: "https://api.anthropic.com/v1/messages",
    model: "claude-sonnet-4-5",
    needsKey: true,
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    protocol: "openai",
    endpoint: "https://api.deepseek.com/chat/completions",
    model: "deepseek-chat",
    needsKey: true,
  },
  {
    id: "gemini",
    label: "Google Gemini",
    protocol: "openai",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    model: "gemini-2.5-flash",
    needsKey: true,
  },
  {
    id: "groq",
    label: "Groq",
    protocol: "openai",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    model: "llama-3.3-70b-versatile",
    needsKey: true,
  },
  {
    id: "mistral",
    label: "Mistral",
    protocol: "openai",
    endpoint: "https://api.mistral.ai/v1/chat/completions",
    model: "mistral-small-latest",
    needsKey: true,
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    protocol: "openai",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    model: "openai/gpt-4o-mini",
    needsKey: true,
  },
  {
    id: "xai",
    label: "xAI (Grok)",
    protocol: "openai",
    endpoint: "https://api.x.ai/v1/chat/completions",
    model: "grok-3-mini",
    needsKey: true,
  },
  {
    id: "moonshot",
    label: "Moonshot (Kimi)",
    protocol: "openai",
    endpoint: "https://api.moonshot.cn/v1/chat/completions",
    model: "moonshot-v1-8k",
    needsKey: true,
  },
  {
    id: "zhipu",
    label: "Zhipu (GLM)",
    protocol: "openai",
    endpoint: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
    model: "glm-4-flash",
    needsKey: true,
  },
  {
    id: "qwen",
    label: "Qwen (DashScope)",
    protocol: "openai",
    endpoint: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
    model: "qwen-plus",
    needsKey: true,
  },
  {
    id: "siliconflow",
    label: "SiliconFlow",
    protocol: "openai",
    endpoint: "https://api.siliconflow.cn/v1/chat/completions",
    model: "Qwen/Qwen2.5-7B-Instruct",
    needsKey: true,
  },
  {
    id: "ollama",
    label: "Ollama (local)",
    protocol: "openai",
    endpoint: "http://localhost:11434/v1/chat/completions",
    model: "llama3.2",
    needsKey: false,
  },
];

export const CUSTOM_PROVIDER_PREFIX = "custom:";

export interface CustomShellAiProvider {
  id: string;
  label: string;
  protocol: ShellAiProtocol;
  endpoint: string;
  model: string;
  apiKey: string;
}

export interface ShellAiConfig {
  /** Built-in preset id, or `custom:<id>` for a user-added endpoint. */
  provider: string;
  protocol: ShellAiProtocol;
  endpoint: string;
  model: string;
  apiKey: string;
  customProviders: CustomShellAiProvider[];
}

export const DEFAULT_SHELL_AI_CONFIG: ShellAiConfig = {
  provider: "pollinations",
  protocol: "openai",
  endpoint: SHELL_AI_PRESETS[0].endpoint,
  model: SHELL_AI_PRESETS[0].model,
  apiKey: "",
  customProviders: [],
};

const STORAGE_KEY = "webadb.online:shell-ai-config";

export function getShellAiPreset(id: string): ShellAiPreset | undefined {
  return SHELL_AI_PRESETS.find((p) => p.id === id);
}

export function isCustomProviderId(id: string): boolean {
  return id.startsWith(CUSTOM_PROVIDER_PREFIX);
}

const isProtocol = (v: unknown): v is ShellAiProtocol => v === "openai" || v === "anthropic";

export function loadShellAiConfig(): ShellAiConfig {
  if (typeof localStorage === "undefined") return DEFAULT_SHELL_AI_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SHELL_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ShellAiConfig>;
    const customProviders: CustomShellAiProvider[] = Array.isArray(parsed.customProviders)
      ? parsed.customProviders
          .filter((p): p is CustomShellAiProvider => Boolean(p && typeof p.id === "string"))
          .map((p) => ({
            id: p.id,
            label: typeof p.label === "string" ? p.label : "Custom endpoint",
            protocol: isProtocol(p.protocol) ? p.protocol : "openai",
            endpoint: typeof p.endpoint === "string" ? p.endpoint : "",
            model: typeof p.model === "string" ? p.model : "",
            apiKey: typeof p.apiKey === "string" ? p.apiKey : "",
          }))
      : [];

    // Migrate the first version of the config (provider was one of
    // pollinations/openai/deepseek/custom and had no protocol/custom list).
    let provider = typeof parsed.provider === "string" ? parsed.provider : "pollinations";
    if (provider === "custom") {
      const id = `${CUSTOM_PROVIDER_PREFIX}${Date.now()}`;
      customProviders.push({
        id,
        label: "Custom endpoint",
        protocol: "openai",
        endpoint: typeof parsed.endpoint === "string" ? parsed.endpoint : "",
        model: typeof parsed.model === "string" ? parsed.model : "",
        apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      });
      provider = id;
    }

    if (isCustomProviderId(provider)) {
      const active = customProviders.find((p) => `${CUSTOM_PROVIDER_PREFIX}${p.id}` === provider);
      if (!active) return { ...DEFAULT_SHELL_AI_CONFIG, customProviders };
      return {
        provider,
        protocol: active.protocol,
        endpoint: active.endpoint,
        model: active.model,
        apiKey: active.apiKey,
        customProviders,
      };
    }

    const preset = getShellAiPreset(provider);
    if (!preset) {
      return { ...DEFAULT_SHELL_AI_CONFIG, customProviders };
    }
    return {
      provider,
      protocol: preset.protocol,
      endpoint:
        typeof parsed.endpoint === "string" && parsed.endpoint.trim()
          ? parsed.endpoint.trim()
          : preset.endpoint,
      model:
        typeof parsed.model === "string" && parsed.model.trim() ? parsed.model.trim() : preset.model,
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      customProviders,
    };
  } catch {
    return DEFAULT_SHELL_AI_CONFIG;
  }
}

export function saveShellAiConfig(config: ShellAiConfig): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Storage can be denied in private contexts; the config still works
    // for the current dialog session.
  }
}

const SYSTEM_PROMPT = [
  "You translate the user's goal into a command for an Android phone's",
  "interactive shell (the same environment as `adb shell` on the device).",
  "Never prefix the command with `adb shell` or `$`.",
  "Prefer standard Android utilities: pm, am, cmd, dumpsys, settings, getprop,",
  "input, content, svc, screencap, logcat, cat, ls, find, grep.",
  "Use a single line when possible; multi-line scripts are allowed only when",
  "genuinely needed. Avoid destructive commands (rm -rf, factory reset, format,",
  "pm clear, disabling core system packages) unless the user explicitly asks",
  "for them. Return ONLY the command — no explanation, no markdown fences.",
].join(" ");

/** Remove model chatter (markdown fences, prompt prefix, adb shell prefix). */
export function cleanAiCommand(raw: string): string {
  let text = raw.trim();
  const fence = /^```(?:[a-zA-Z0-9_+-]+)?\s*\n([\s\S]*?)\n```$/;
  const m = fence.exec(text);
  if (m) text = m[1].trim();
  text = text.replace(/^\$\s+/gm, "");
  text = text.replace(/^adb\s+shell\s+/i, "");
  return text.trim();
}

export class ShellAiError extends Error {
  status: number | null;
  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "ShellAiError";
    this.status = status;
  }
}

function readOpenAiContent(data: unknown): string {
  const body = data as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const content = body.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && typeof part === "object" && "text" in part ? String(part.text) : ""))
      .join("");
  }
  return "";
}

function readAnthropicContent(data: unknown): string {
  const body = data as { content?: Array<{ type?: string; text?: string }> };
  if (!Array.isArray(body.content)) return "";
  return body.content
    .filter((part) => part && (part.type === "text" || part.type === undefined))
    .map((part) => part.text ?? "")
    .join("");
}

export interface ShellAiGenerateOptions {
  history?: AiConversationTurn[];
  includeOutput?: boolean;
}

function buildHistoryContext(
  turns: AiConversationTurn[],
  includeOutput: boolean,
): string {
  const parts: string[] = [];
  for (const turn of turns.slice(-8)) {
    let entry = `Goal: ${turn.prompt}\nCommand: ${turn.command}`;
    if (includeOutput && turn.output && turn.output.trim()) {
      entry += `\nOutput:\n${turn.output.trim().slice(0, 2000)}`;
    }
    parts.push(entry);
  }
  return parts.join("\n\n---\n\n").slice(-8000);
}

export async function generateShellCommand(
  goal: string,
  config: ShellAiConfig,
  signal?: AbortSignal,
  options?: ShellAiGenerateOptions,
): Promise<string> {
  const prompt = goal.trim();
  if (!prompt) throw new ShellAiError("Describe what you want to do first.");
  const endpoint = config.endpoint.trim();
  if (!endpoint) throw new ShellAiError("Set an API endpoint in AI settings first.");
  const preset = isCustomProviderId(config.provider) ? undefined : getShellAiPreset(config.provider);
  const needsKey = preset?.needsKey ?? false;
  if (needsKey && !config.apiKey.trim()) {
    throw new ShellAiError("Add an API key in AI settings for this provider.");
  }
  const protocol = config.protocol;
  const model = config.model.trim();

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.apiKey.trim()) {
    if (protocol === "anthropic") {
      headers["x-api-key"] = config.apiKey.trim();
      headers["anthropic-version"] = "2023-06-01";
      headers["anthropic-dangerous-direct-browser-access"] = "true";
      // Some Anthropic-compatible gateways authenticate with Bearer instead.
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    } else {
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    }
  }
  if (protocol === "anthropic") {
    headers["anthropic-version"] = headers["anthropic-version"] ?? "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
  }

  const historyText =
    options?.history && options.history.length > 0
      ? buildHistoryContext(options.history, Boolean(options.includeOutput))
      : "";
  const messages: Array<{ role: "user" | "assistant"; content: string }> = [];
  if (historyText) {
    messages.push({
      role: "user",
      content: `Previous conversation (use it as context for the follow-up goal):\n\n${historyText}`,
    });
    messages.push({
      role: "assistant",
      content: "Understood. I will use this context for the next command.",
    });
  }
  messages.push({
    role: "user",
    content: historyText ? `Follow-up goal: ${prompt}` : prompt,
  });

  const body =
    protocol === "anthropic"
      ? {
          model: model || undefined,
          max_tokens: 400,
          temperature: 0.1,
          system: SYSTEM_PROMPT,
          messages,
        }
      : {
          model: model || undefined,
          messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
          temperature: 0.1,
          max_tokens: 400,
        };

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      signal,
      body: JSON.stringify(body),
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ShellAiError(
      `Could not reach the AI endpoint: ${e instanceof Error ? e.message : String(e)}`,
    );
  }

  if (!response.ok) {
    let detail = "";
    try {
      const text = await response.text();
      detail = text.slice(0, 300);
    } catch {
      // ignore body errors
    }
    if (response.status === 402 || /FREE_LIMIT/i.test(detail)) {
      throw new ShellAiError(
        "The free AI endpoint is rate-limited right now. Wait a moment, or add your own API key in AI settings.",
        402,
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new ShellAiError(
        `AI request failed (${response.status}): check your API key, provider, or endpoint.${detail ? ` ${detail}` : ""}`,
        response.status,
      );
    }
    throw new ShellAiError(
      `AI request failed (${response.status}${detail ? `: ${detail}` : ""})`,
      response.status,
    );
  }

  const data = await response.json();
  const content = protocol === "anthropic" ? readAnthropicContent(data) : readOpenAiContent(data);
  const command = cleanAiCommand(content);
  if (!command) throw new ShellAiError("The AI returned an empty command. Try rephrasing.");
  return command;
}
