/**
 * POST /api/agent/topup { clientId, credits } with X-Topup-Secret header.
 * Manual operations endpoint; requires AGENT_TOPUP_SECRET.
 */
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

export const onRequestPost = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) return json({ error: "credits store not configured" }, 503);
  if (!env.AGENT_TOPUP_SECRET) return json({ error: "topup disabled" }, 503);
  const secret = request.headers.get("X-Topup-Secret") || "";
  if (secret !== env.AGENT_TOPUP_SECRET) return json({ error: "forbidden" }, 403);
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad JSON" }, 400);
  }
  const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
  const credits = Number(body.credits);
  if (!clientId || !Number.isFinite(credits)) return json({ error: "clientId and credits required" }, 400);
  const key = `credits:${clientId}`;
  const raw = await env.AGENT_KV.get(key);
  const current = Number.isFinite(Number(raw)) ? Number(raw) : 0;
  const next = Math.max(0, current + Math.trunc(credits));
  await env.AGENT_KV.put(key, String(next));
  return json({ credits: next });
};
