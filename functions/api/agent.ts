/**
 * Cloudflare Pages Function: hosted Agent model proxy with credits and
 * admin-managed settings (KV). Admin config lives in KV `admin:config`,
 * written by /admin via /api/admin/config.
 */

const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...extra },
  });

async function loadConfig(env: any): Promise<any> {
  const cfg: any = {
    upstreamUrl: env.AGENT_UPSTREAM_URL || "",
    upstreamApiKey: env.AGENT_UPSTREAM_API_KEY || "",
    model: env.AGENT_MODEL || "gpt-4o-mini",
    freeCredits: Number.parseInt(env.AGENT_FREE_CREDITS ?? "3", 10) || 3,
    creditsPerPurchase: Number.parseInt(env.AGENT_CREDITS_PER_PURCHASE ?? "100", 10) || 100,
  };
  if (!env.AGENT_KV) return cfg;
  try {
    const raw = await env.AGENT_KV.get("admin:config");
    if (raw) Object.assign(cfg, JSON.parse(raw));
  } catch {
    // fall back to env defaults
  }
  return cfg;
}

async function getCredits(env: any, cfg: any, clientId: string): Promise<number> {
  const key = `credits:${clientId}`;
  const raw = await env.AGENT_KV.get(key);
  if (raw !== null) {
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  }
  const n = Math.max(0, Number.parseInt(String(cfg.freeCredits ?? 3), 10) || 0);
  await env.AGENT_KV.put(key, String(n));
  return n;
}

export const onRequestPost = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) {
    return json({ error: { code: "NOT_CONFIGURED", message: "Hosted Agent KV namespace is not bound." } }, 503);
  }
  const clientId = request.headers.get("X-Agent-Client-Id")?.trim();
  if (!clientId) return json({ error: { code: "NO_CLIENT", message: "Missing client id." } }, 400);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: { code: "BAD_REQUEST", message: "Invalid JSON body." } }, 400);
  }

  const cfg = await loadConfig(env);
  if (!cfg.upstreamUrl || !cfg.upstreamApiKey) {
    return json(
      { error: { code: "NOT_CONFIGURED", message: "Hosted Agent model is not configured. Open /admin to bind an API key." } },
      503,
    );
  }

  const charge = body.charge !== false;
  let credits = await getCredits(env, cfg, clientId);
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
    model: cfg.model || body.model || "gpt-4o-mini",
    messages: body.messages,
    tools: body.tools,
    tool_choice: body.tool_choice ?? "auto",
    temperature: 0.2,
  };
  let upstream: Response;
  try {
    upstream = await fetch(cfg.upstreamUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.upstreamApiKey}`,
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
    headers: { "Content-Type": "application/json", "X-Agent-Credits": String(credits) },
  });
};
