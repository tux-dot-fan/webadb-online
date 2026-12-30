/** GET /api/agent/credits?clientId=... → { credits: number } */
const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...extra },
  });

async function loadConfig(env: any): Promise<any> {
  const cfg: any = {
    freeCredits: Number.parseInt(env.AGENT_FREE_CREDITS ?? "3", 10) || 3,
  };
  if (env.AGENT_KV) {
    try {
      const raw = await env.AGENT_KV.get("admin:config");
      if (raw) Object.assign(cfg, JSON.parse(raw));
    } catch {}
  }
  return cfg;
}

export const onRequestGet = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) {
    return json({ error: { code: "NOT_CONFIGURED", message: "Hosted Agent KV namespace is not bound." } }, 503);
  }
  const url = new URL(request.url);
  const clientId = url.searchParams.get("clientId")?.trim();
  if (!clientId) return json({ error: { code: "NO_CLIENT", message: "Missing clientId." } }, 400);
  const cfg = await loadConfig(env);
  const key = `credits:${clientId}`;
  const raw = await env.AGENT_KV.get(key);
  let credits = raw === null ? NaN : Number(raw);
  if (!Number.isFinite(credits)) {
    const initial = Number.parseInt(String(cfg.freeCredits ?? 3), 10);
    credits = Number.isFinite(initial) ? Math.max(0, initial) : 3;
    await env.AGENT_KV.put(key, String(credits));
  }
  return json({ credits: Math.max(0, Math.floor(credits)) });
};
