/**
 * Cloudflare Pages Function: hosted Agent model proxy with credits.
 *
 * POST /api/agent  (same-origin)
 * Headers: X-Agent-Client-Id: <anonymous client id>
 * Body: { charge: boolean, messages, tools, tool_choice }
 *
 * Credits are stored in KV under `credits:<clientId>`. A new client id
 * starts with AGENT_FREE_CREDITS (default 3). When `charge` is true, one
 * credit is consumed before the upstream call. Follow-up tool-loop calls
 * pass `charge: false`.
 *
 * Required env:
 *   AGENT_KV               KV namespace binding
 *   AGENT_UPSTREAM_URL     OpenAI-compatible /chat/completions URL
 *   AGENT_UPSTREAM_API_KEY
 *   AGENT_MODEL            default model name
 * Optional:
 *   AGENT_FREE_CREDITS     default "3"
 */

const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...extra },
  });

async function getCredits(env: any, clientId: string): Promise<number> {
  const key = `credits:${clientId}`;
  const raw = await env.AGENT_KV.get(key);
  if (raw !== null) {
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  }
  const initial = Number.parseInt(env.AGENT_FREE_CREDITS ?? "3", 10);
  const n = Number.isFinite(initial) ? Math.max(0, initial) : 3;
  await env.AGENT_KV.put(key, String(n));
  return n;
}

export const onRequestPost = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) return json({ error: { code: "NOT_CONFIGURED", message: "Hosted Agent credits store is not configured." } }, 503);
  if (!env.AGENT_UPSTREAM_URL || !env.AGENT_UPSTREAM_API_KEY) {
    return json({ error: { code: "NOT_CONFIGURED", message: "Hosted Agent model is not configured." } }, 503);
  }
  const clientId = request.headers.get("X-Agent-Client-Id")?.trim();
  if (!clientId) return json({ error: { code: "NO_CLIENT", message: "Missing client id." } }, 400);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: { code: "BAD_REQUEST", message: "Invalid JSON body." } }, 400);
  }
  const charge = body.charge !== false;
  let credits = await getCredits(env, clientId);
  if (charge) {
    if (credits <= 0) {
      return json(
        { error: { code: "NO_CREDITS", message: "No credits left. Buy credits or switch to your own API key." } },
        402,
        { "X-Agent-Credits": "0" },
      );
    }
    credits -= 1;
    await env.AGENT_KV.put(`credits:${clientId}`, String(credits));
  }

  const upstreamBody: Record<string, unknown> = {
    model: env.AGENT_MODEL || body.model,
    messages: body.messages,
    tools: body.tools,
    tool_choice: body.tool_choice ?? "auto",
    temperature: 0.2,
  };
  let upstream: Response;
  try {
    upstream = await fetch(env.AGENT_UPSTREAM_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.AGENT_UPSTREAM_API_KEY}`,
      },
      body: JSON.stringify(upstreamBody),
    });
  } catch (e) {
    return json(
      { error: { code: "UPSTREAM_ERROR", message: `Upstream request failed: ${e instanceof Error ? e.message : String(e)}` } },
      502,
      { "X-Agent-Credits": String(credits) },
    );
  }
  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: {
      "Content-Type": "application/json",
      "X-Agent-Credits": String(credits),
    },
  });
};
