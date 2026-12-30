/**
 * Natural-language → Android shell command generator for the Terminal app.
 *
 * Static site, so the browser calls an OpenAI-compatible chat completions
 * endpoint directly. Pollinations' free endpoint is the zero-config
 * default (no API key, rate-limited per network); users can switch to
 * OpenAI, DeepSeek or any compatible endpoint with their own key in the
 * dialog's settings.
 */

export type ShellAiProvider = "pollinations" | "openai" | "deepseek" | "custom";

export interface ShellAiConfig {
  provider: ShellAiProvider;
  endpoint: string;
  model: string;
  apiKey: string;
}

export const SHELL_AI_PROVIDERS: Record<
  ShellAiProvider,
  { label: string; endpoint: string; model: string; needsKey: boolean }
> = {
  pollinations: {
    label: "Pollinations (free)",
    endpoint: "https://text.pollinations.ai/openai",
    model: "openai-fast",
    needsKey: false,
  },
  openai: {
    label: "OpenAI",
    endpoint: "https://api.openai.com/v1/chat/completions",
    model: "gpt-4o-mini",
    needsKey: true,
  },
  deepseek: {
    label: "DeepSeek",
    endpoint: "https://api.deepseek.com/chat/completions",
    model: "deepseek-chat",
    needsKey: true,
  },
  custom: {
    label: "Custom",
    endpoint: "",
    model: "",
    needsKey: false,
  },
};

export const DEFAULT_SHELL_AI_CONFIG: ShellAiConfig = {
  provider: "pollinations",
  endpoint: SHELL_AI_PROVIDERS.pollinations.endpoint,
  model: SHELL_AI_PROVIDERS.pollinations.model,
  apiKey: "",
};

const STORAGE_KEY = "webadb.online:shell-ai-config";

export function loadShellAiConfig(): ShellAiConfig {
  if (typeof localStorage === "undefined") return DEFAULT_SHELL_AI_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SHELL_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ShellAiConfig>;
    const provider = (["pollinations", "openai", "deepseek", "custom"] as const).includes(
      parsed.provider as ShellAiProvider,
    )
      ? (parsed.provider as ShellAiProvider)
      : "pollinations";
    const fallback = SHELL_AI_PROVIDERS[provider];
    return {
      provider,
      endpoint:
        typeof parsed.endpoint === "string" && parsed.endpoint.trim()
          ? parsed.endpoint.trim()
          : fallback.endpoint,
      model:
        typeof parsed.model === "string" && parsed.model.trim()
          ? parsed.model.trim()
          : fallback.model,
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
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
  "input, content, svc, screencap, screencap, logcat, cat, ls, find, grep.",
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

export async function generateShellCommand(
  goal: string,
  config: ShellAiConfig,
  signal?: AbortSignal,
): Promise<string> {
  const prompt = goal.trim();
  if (!prompt) throw new ShellAiError("Describe what you want to do first.");
  const endpoint = config.endpoint.trim();
  if (!endpoint) throw new ShellAiError("Set an API endpoint in AI settings first.");
  if (config.provider !== "pollinations" && !config.apiKey.trim()) {
    throw new ShellAiError("Add an API key in AI settings for this provider.");
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.apiKey.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      signal,
      body: JSON.stringify({
        model: config.model.trim() || undefined,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: prompt },
        ],
        temperature: 0.1,
        max_tokens: 400,
      }),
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
    throw new ShellAiError(
      `AI request failed (${response.status}${detail ? `: ${detail}` : ""})`,
      response.status,
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const content = data.choices?.[0]?.message?.content ?? "";
  const command = cleanAiCommand(content);
  if (!command) throw new ShellAiError("The AI returned an empty command. Try rephrasing.");
  return command;
}
