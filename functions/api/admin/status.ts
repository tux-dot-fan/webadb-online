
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

export const onRequestGet = async (context: any): Promise<Response> => {
  const { env } = context;
  if (!env.AGENT_KV) {
    return json({ ok: true, kv: false, needsSetup: false, configured: false });
  }
  try {
    const tokenHash = await env.AGENT_KV.get("admin:tokenHash");
    const cfg = await readConfig(env);
    return json({
      ok: true,
      kv: true,
      needsSetup: !tokenHash,
      configured: Boolean(cfg.upstreamUrl && cfg.upstreamApiKey),
    });
  } catch (e) {
    return json({ ok: false, kv: false, error: e instanceof Error ? e.message : String(e) });
  }
};
