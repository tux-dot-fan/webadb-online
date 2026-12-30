/**
 * Agent loop for the Terminal app: multi-turn conversation where the model
 * can call two tools — `shell` (run a command in the active terminal and
 * read its output) and `screenshot` (capture the phone screen and feed the
 * image back to the model for multimodal reasoning).
 *
 * Transport is either the hosted endpoint (`/api/agent`, OpenAI-compatible
 * upstream with server-side credits) or the user's own OpenAI/Anthropic key.
 */

import {
  getShellAiPreset,
  isCustomProviderId,
  type ShellAiConfig,
} from "@/lib/shell-ai";
import { agentApiUrl } from "@/lib/agent-api";

export type AgentRole = "user" | "assistant" | "tool";

export interface AgentToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface AgentTranscriptItem {
  role: AgentRole;
  text?: string;
  images?: string[];
  toolCalls?: AgentToolCall[];
  toolCallId?: string;
  toolName?: string;
  image?: string;
}

export interface AgentEvent {
  transcript: AgentTranscriptItem[];
}

export interface AgentRunOptions {
  mode: "hosted" | "byok";
  clientId?: string;
  config?: ShellAiConfig;
  transcript: AgentTranscriptItem[];
  userText: string;
  userImages?: string[];
  shell: (command: string) => Promise<string>;
  screenshot: () => Promise<string>;
  onUpdate?: (event: AgentEvent) => void;
  onCredits?: (credits: number) => void;
  signal?: AbortSignal;
}

export class AgentError extends Error {
  status: number | null;
  code: string | null;
  constructor(message: string, status: number | null = null, code: string | null = null) {
    super(message);
    this.name = "AgentError";
    this.status = status;
    this.code = code;
  }
}

const HOSTED_ENDPOINT = agentApiUrl("/api/agent");

export function getAgentClientId(): string {
  if (typeof localStorage === "undefined") return "";
  const key = "webadb.online:agent-client-id";
  try {
    let id = localStorage.getItem(key);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `c-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return `c-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

const AGENT_SYSTEM_PROMPT = [
  "You are Tango Agent, an Android device agent operating inside a browser ADB terminal.",
  "You can call tools:",
  "- shell: run a command in the connected Android device's interactive shell (the same environment as `adb shell`). The returned text is the command output. Never prefix commands with `adb shell`.",
  "- screenshot: capture the current phone screen and return it as an image you can inspect.",
  "Use tools when needed, inspect their results, and continue until the user's goal is complete.",
  "Prefer safe, non-destructive commands. Do not run destructive commands (rm -rf, factory reset, format, pm clear, disabling core packages) unless the user explicitly asks.",
  "When you are done, reply with a short summary of what you did and what you observed. Do not invent command output — rely on the tool results.",
  "If a screenshot is useful (e.g. checking what is on screen, UI state, or an app), call the screenshot tool.",
].join(" ");

interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

const TOOLS: ToolDefinition[] = [
  {
    name: "shell",
    description:
      "Execute a command in the connected Android device's interactive shell and return its output. Do not prefix with adb shell.",
    parameters: {
      type: "object",
      properties: {
        command: { type: "string", description: "The shell command to execute on the device." },
      },
      required: ["command"],
    },
  },
  {
    name: "screenshot",
    description:
      "Capture the current device screen as an image. Use this to see what is currently displayed on the phone.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
];

const OPENAI_TOOLS = TOOLS.map((tool) => ({
  type: "function",
  function: {
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  },
}));

const ANTHROPIC_TOOLS = TOOLS.map((tool) => ({
  name: tool.name,
  description: tool.description,
  input_schema: tool.parameters,
}));

function parseArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object") return raw as Record<string, unknown>;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return {};
}

function parseDataUrl(dataUrl: string): { mime: string; data: string } {
  const match = /^data:([^;,]+);base64,(.*)$/s.exec(dataUrl);
  if (match) return { mime: match[1], data: match[2] };
  return { mime: "image/png", data: dataUrl };
}

/** Downscale a screenshot data URL to keep vision tokens / payloads sane. */
export async function resizeImageDataUrl(dataUrl: string, maxDim = 1000): Promise<string> {
  if (typeof document === "undefined") return dataUrl;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("image load failed"));
      image.src = dataUrl;
    });
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    if (scale >= 1) return dataUrl;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const out = canvas.toDataURL("image/jpeg", 0.85);
    return out.startsWith("data:image/") ? out : dataUrl;
  } catch {
    return dataUrl;
  }
}

function buildOpenAiMessages(transcript: AgentTranscriptItem[]): unknown[] {
  const messages: unknown[] = [{ role: "system", content: AGENT_SYSTEM_PROMPT }];
  let pendingImages: string[] = [];
  const flushImages = () => {
    if (!pendingImages.length) return;
    messages.push({
      role: "user",
      content: [
        { type: "text", text: "Image(s) returned by the screenshot tool:" },
        ...pendingImages.map((url) => ({ type: "image_url", image_url: { url } })),
      ],
    });
    pendingImages = [];
  };
  for (const item of transcript) {
    if (item.role === "user") {
      flushImages();
      if (item.images && item.images.length > 0) {
        messages.push({
          role: "user",
          content: [
            ...(item.text ? [{ type: "text", text: item.text }] : []),
            ...item.images.map((url) => ({ type: "image_url", image_url: { url } })),
          ],
        });
      } else {
        messages.push({ role: "user", content: item.text ?? "" });
      }
    } else if (item.role === "assistant") {
      flushImages();
      const message: Record<string, unknown> = {
        role: "assistant",
        content: item.text ?? null,
      };
      if (item.toolCalls && item.toolCalls.length > 0) {
        message.tool_calls = item.toolCalls.map((call) => ({
          id: call.id,
          type: "function",
          function: {
            name: call.name,
            arguments: JSON.stringify(call.arguments ?? {}),
          },
        }));
      }
      messages.push(message);
    } else if (item.role === "tool") {
      messages.push({
        role: "tool",
        tool_call_id: item.toolCallId ?? "",
        content: item.text ?? "",
      });
      if (item.image) pendingImages.push(item.image);
    }
  }
  flushImages();
  return messages;
}

function buildAnthropicMessages(transcript: AgentTranscriptItem[]): unknown[] {
  const messages: unknown[] = [];
  for (let i = 0; i < transcript.length; i++) {
    const item = transcript[i];
    if (item.role === "tool") {
      // Group consecutive tool results into one user message (Anthropic
      // expects all tool_result blocks for an assistant turn together).
      const blocks: unknown[] = [];
      while (i < transcript.length && transcript[i].role === "tool") {
        const tool = transcript[i];
        if (tool.image) {
          const parsed = parseDataUrl(tool.image);
          blocks.push({
            type: "tool_result",
            tool_use_id: tool.toolCallId ?? "",
            content: [
              { type: "text", text: tool.text ?? "" },
              {
                type: "image",
                source: { type: "base64", media_type: parsed.mime, data: parsed.data },
              },
            ],
          });
        } else {
          blocks.push({
            type: "tool_result",
            tool_use_id: tool.toolCallId ?? "",
            content: tool.text ?? "",
          });
        }
        i++;
      }
      i--;
      messages.push({ role: "user", content: blocks });
      continue;
    }
    if (item.role === "user") {
      if (item.images && item.images.length > 0) {
        const blocks: unknown[] = [];
        if (item.text) blocks.push({ type: "text", text: item.text });
        for (const url of item.images) {
          const parsed = parseDataUrl(url);
          blocks.push({
            type: "image",
            source: { type: "base64", media_type: parsed.mime, data: parsed.data },
          });
        }
        messages.push({ role: "user", content: blocks });
      } else {
        messages.push({ role: "user", content: item.text ?? "" });
      }
    } else if (item.role === "assistant") {
      const blocks: unknown[] = [];
      if (item.text) blocks.push({ type: "text", text: item.text });
      if (item.toolCalls) {
        for (const call of item.toolCalls) {
          blocks.push({
            type: "tool_use",
            id: call.id,
            name: call.name,
            input: call.arguments ?? {},
          });
        }
      }
      messages.push({ role: "assistant", content: blocks.length ? blocks : "" });
    }
  }
  return messages;
}

function parseOpenAiResponse(data: unknown): {
  text: string;
  toolCalls: AgentToolCall[];
} {
  const body = data as {
    choices?: Array<{
      message?: { content?: unknown; tool_calls?: Array<Record<string, unknown>> };
    }>;
  };
  const message = body.choices?.[0]?.message;
  let text = "";
  const content = message?.content;
  if (typeof content === "string") text = content;
  else if (Array.isArray(content)) {
    text = content
      .map((part) =>
        part && typeof part === "object" && "text" in part ? String((part as { text: unknown }).text) : "",
      )
      .join("");
  }
  const toolCalls: AgentToolCall[] = [];
  for (const raw of message?.tool_calls ?? []) {
    const fn = (raw.function ?? {}) as { name?: string; arguments?: unknown };
    const id = typeof raw.id === "string" ? raw.id : `call-${Date.now()}-${toolCalls.length}`;
    const name = typeof fn.name === "string" ? fn.name : "";
    if (!name) continue;
    toolCalls.push({ id, name, arguments: parseArgs(fn.arguments) });
  }
  return { text: text.trim(), toolCalls };
}

function parseAnthropicResponse(data: unknown): {
  text: string;
  toolCalls: AgentToolCall[];
} {
  const body = data as {
    content?: Array<{ type?: string; text?: string; id?: string; name?: string; input?: unknown }>;
  };
  const texts: string[] = [];
  const toolCalls: AgentToolCall[] = [];
  for (const block of body.content ?? []) {
    if (!block) continue;
    if ((block.type === "text" || block.type === undefined) && typeof block.text === "string") {
      texts.push(block.text);
    } else if (block.type === "tool_use" && block.name) {
      toolCalls.push({
        id: block.id ?? `tool-${Date.now()}-${toolCalls.length}`,
        name: block.name,
        arguments: parseArgs(block.input),
      });
    }
  }
  return { text: texts.join("\n").trim(), toolCalls };
}

function parseResponseError(status: number, text: string): AgentError {
  let code: string | null = null;
  let detail = "";
  try {
    const parsed = JSON.parse(text) as {
      error?: { code?: string; message?: string } | string;
      code?: string;
      message?: string;
    };
    if (typeof parsed.error === "string") detail = parsed.error;
    else if (parsed.error) {
      code = parsed.error.code ?? parsed.code ?? null;
      detail = parsed.error.message ?? parsed.message ?? "";
    } else {
      code = parsed.code ?? null;
      detail = parsed.message ?? "";
    }
  } catch {
    detail = text.slice(0, 300);
  }
  if (status === 402 || code === "NO_CREDITS") {
    return new AgentError(
      detail || "No credits left. Buy credits or switch to your own API key in AI settings.",
      402,
      "NO_CREDITS",
    );
  }
  if (status === 401 || status === 403) {
    return new AgentError(
      `Agent request failed (${status}): check your API key or endpoint.${detail ? ` ${detail}` : ""}`,
      status,
      code,
    );
  }
  return new AgentError(
    `Agent request failed (${status}${detail ? `: ${detail}` : ""})`,
    status,
    code,
  );
}

export async function runAgentTurn(options: AgentRunOptions): Promise<AgentTranscriptItem[]> {
  const transcript: AgentTranscriptItem[] = [
    ...options.transcript,
    { role: "user", text: options.userText, images: options.userImages },
  ];
  options.onUpdate?.({ transcript: [...transcript] });

  const maxSteps = 10;
  for (let step = 0; step < maxSteps; step++) {
    if (options.signal?.aborted) throw new DOMException("Aborted", "AbortError");

    let parsed: { text: string; toolCalls: AgentToolCall[] };
    if (options.mode === "hosted") {
      const charge = step === 0;
      const clientId = options.clientId || getAgentClientId();
      let response: Response;
      try {
        response = await fetch(HOSTED_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Agent-Client-Id": clientId },
          signal: options.signal,
          body: JSON.stringify({
            charge,
            messages: buildOpenAiMessages(transcript),
            tools: OPENAI_TOOLS,
            tool_choice: "auto",
          }),
        });
      } catch (e) {
        if (options.signal?.aborted) throw e;
        throw new AgentError(
          `Could not reach the hosted Agent endpoint: ${e instanceof Error ? e.message : String(e)}`,
        );
      }
      const creditsHeader = response.headers.get("X-Agent-Credits");
      if (creditsHeader !== null && Number.isFinite(Number(creditsHeader))) {
        options.onCredits?.(Number(creditsHeader));
      }
      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw parseResponseError(response.status, text);
      }
      parsed = parseOpenAiResponse(await response.json());
    } else {
      const config = options.config;
      if (!config) throw new AgentError("AI provider settings are missing.");
      const endpoint = config.endpoint.trim();
      if (!endpoint) throw new AgentError("Set an API endpoint in AI settings first.");
      const preset = isCustomProviderId(config.provider)
        ? undefined
        : getShellAiPreset(config.provider);
      if ((preset?.needsKey ?? false) && !config.apiKey.trim()) {
        throw new AgentError("Add an API key in AI settings for this provider.");
      }
      const protocol = config.protocol;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (config.apiKey.trim()) {
        if (protocol === "anthropic") {
          headers["x-api-key"] = config.apiKey.trim();
          headers["anthropic-version"] = "2023-06-01";
          headers["anthropic-dangerous-direct-browser-access"] = "true";
          headers.Authorization = `Bearer ${config.apiKey.trim()}`;
        } else {
          headers.Authorization = `Bearer ${config.apiKey.trim()}`;
        }
      }
      if (protocol === "anthropic") {
        headers["anthropic-version"] = headers["anthropic-version"] ?? "2023-06-01";
        headers["anthropic-dangerous-direct-browser-access"] = "true";
      }
      const body =
        protocol === "anthropic"
          ? {
              model: config.model.trim() || undefined,
              max_tokens: 1024,
              system: AGENT_SYSTEM_PROMPT,
              tools: ANTHROPIC_TOOLS,
              messages: buildAnthropicMessages(transcript),
            }
          : {
              model: config.model.trim() || undefined,
              messages: buildOpenAiMessages(transcript),
              tools: OPENAI_TOOLS,
              tool_choice: "auto",
              temperature: 0.2,
            };
      let response: Response;
      try {
        response = await fetch(endpoint, {
          method: "POST",
          headers,
          signal: options.signal,
          body: JSON.stringify(body),
        });
      } catch (e) {
        if (options.signal?.aborted) throw e;
        throw new AgentError(
          `Could not reach the AI endpoint: ${e instanceof Error ? e.message : String(e)}`,
        );
      }
      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw parseResponseError(response.status, text);
      }
      const data = await response.json();
      parsed =
        protocol === "anthropic"
          ? parseAnthropicResponse(data)
          : parseOpenAiResponse(data);
    }

    const assistantItem: AgentTranscriptItem = {
      role: "assistant",
      text: parsed.text || undefined,
      toolCalls: parsed.toolCalls.length ? parsed.toolCalls : undefined,
    };
    transcript.push(assistantItem);
    options.onUpdate?.({ transcript: [...transcript] });

    if (parsed.toolCalls.length === 0) {
      return transcript;
    }

    for (const call of parsed.toolCalls) {
      if (options.signal?.aborted) throw new DOMException("Aborted", "AbortError");
      let resultText = "";
      let image: string | undefined;
      try {
        if (call.name === "shell") {
          const command =
            typeof call.arguments.command === "string" ? call.arguments.command : "";
          if (!command.trim()) {
            resultText = "Error: the shell tool requires a non-empty `command` argument.";
          } else {
            resultText = await options.shell(command);
            if (!resultText.trim()) resultText = "(no output)";
          }
        } else if (call.name === "screenshot") {
          const dataUrl = await options.screenshot();
          image = await resizeImageDataUrl(dataUrl, 1000);
          resultText = "Screenshot captured.";
        } else {
          resultText = `Error: unknown tool ${call.name}`;
        }
      } catch (e) {
        resultText = `Tool failed: ${e instanceof Error ? e.message : String(e)}`;
      }
      const toolItem: AgentTranscriptItem = {
        role: "tool",
        toolCallId: call.id,
        toolName: call.name,
        text: resultText.slice(0, 4000),
        image,
      };
      transcript.push(toolItem);
      options.onUpdate?.({ transcript: [...transcript] });
    }
  }

  throw new AgentError(
    "The agent reached the maximum number of tool steps without finishing.",
    null,
    "MAX_STEPS",
  );
}
