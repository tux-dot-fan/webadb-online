/** POST /api/agent/webhook — Stripe webhook adds credits. */
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

async function hmacHex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function loadConfig(env: any): Promise<any> {
  const cfg: any = { creditsPerPurchase: Number.parseInt(env.AGENT_CREDITS_PER_PURCHASE ?? "100", 10) || 100 };
  if (env.AGENT_KV) {
    try {
      const raw = await env.AGENT_KV.get("admin:config");
      if (raw) Object.assign(cfg, JSON.parse(raw));
    } catch {}
  }
  return cfg;
}

export const onRequestPost = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) return json({ error: "credits store not configured" }, 503);
  const raw = await request.text();
  const cfg = await loadConfig(env);
  const secret = cfg.stripeWebhookSecret || env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return json({ error: "webhook secret not configured" }, 503);
  const header = request.headers.get("stripe-signature") || "";
  const parts: Record<string, string> = Object.fromEntries(
    header.split(",").map((part: string) => {
      const index = part.indexOf("=");
      return [part.slice(0, index).trim(), part.slice(index + 1).trim()];
    }),
  );
  const timestamp = parts.t;
  const signature = parts.v1;
  if (!timestamp || !signature) return json({ error: "missing signature" }, 400);
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return json({ error: "timestamp outside tolerance" }, 400);
  const expected = await hmacHex(secret, `${timestamp}.${raw}`);
  if (!safeEqual(expected, signature)) return json({ error: "invalid signature" }, 400);
  let event: any;
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ error: "invalid JSON" }, 400);
  }
  if (event.type === "checkout.session.completed") {
    const session = event.data?.object ?? {};
    const clientId = session.metadata?.clientId || session.client_reference_id || "";
    if (clientId) {
      const add = Number.parseInt(String(cfg.creditsPerPurchase ?? 100), 10) || 100;
      const key = `credits:${clientId}`;
      const currentRaw = await env.AGENT_KV.get(key);
      const current = Number.isFinite(Number(currentRaw)) ? Math.max(0, Number(currentRaw)) : 0;
      await env.AGENT_KV.put(key, String(current + add));
    }
  }
  return json({ received: true });
};
