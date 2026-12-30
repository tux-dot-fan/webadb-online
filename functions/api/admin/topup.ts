
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function authorized(request: Request, env: any): Promise<boolean> {
  if (!env.AGENT_KV) return false;
  const header = request.headers.get("Authorization") || "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token) return false;
  const expected = await env.AGENT_KV.get("admin:tokenHash");
  if (!expected) return false;
  return (await sha256Hex(token)) === expected;
}

async function readConfig(env: any): Promise<any> {
  const defaults: any = {
    upstreamUrl: env.AGENT_UPSTREAM_URL || "",
    upstreamApiKey: env.AGENT_UPSTREAM_API_KEY || "",
    model: env.AGENT_MODEL || "gpt-4o-mini",
    freeCredits: 3,
    creditsPerPurchase: 100,
    stripeSecretKey: env.STRIPE_SECRET_KEY || "",
    stripePriceId: env.STRIPE_PRICE_ID || "",
    stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET || "",
    checkoutUrl: "",
    topupSecret: env.AGENT_TOPUP_SECRET || "",
  };
  try {
    const raw = await env.AGENT_KV.get("admin:config");
    if (raw) Object.assign(defaults, JSON.parse(raw));
  } catch {}
  return defaults;
}

export const onRequestPost = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) return json({ error: { code: "KV_NOT_CONFIGURED", message: "Bind an AGENT_KV namespace to this Pages project." } }, 503);
  if (!(await authorized(request, env))) return json({ error: "unauthorized" }, 401);
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: { code: "BAD_REQUEST", message: "Invalid JSON." } }, 400);
  }
  const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
  const credits = Number(body.credits);
  if (!clientId || !Number.isFinite(credits)) return json({ error: "clientId and credits required" }, 400);
  const key = `credits:${clientId}`;
  const raw = await env.AGENT_KV.get(key);
  const current = Number.isFinite(Number(raw)) ? Math.max(0, Number(raw)) : 0;
  const next = Math.max(0, current + Math.trunc(credits));
  await env.AGENT_KV.put(key, String(next));
  return json({ credits: next });
};
