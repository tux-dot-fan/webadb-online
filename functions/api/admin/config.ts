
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
    emailProvider: "",
    sesSecretId: "",
    sesSecretKey: "",
    sesRegion: "ap-guangzhou",
    sesEndpoint: "https://ses.tencentcloudapi.com",
    sesFromEmail: "",
    sesFromName: "WebADB",
    smtpHost: "smtp.exmail.qq.com",
    smtpPort: 465,
    smtpUser: "",
    smtpPass: "",
    smtpFrom: "",
    smtpFromName: "WebADB",
  };
  try {
    const raw = await env.AGENT_KV.get("admin:config");
    if (raw) Object.assign(defaults, JSON.parse(raw));
  } catch {}
  return defaults;
}

const STRING_KEYS = [
  "upstreamUrl", "upstreamApiKey", "model", "stripeSecretKey", "stripePriceId",
  "stripeWebhookSecret", "checkoutUrl", "topupSecret", "googleClientId",
  "emailProvider", "sesSecretId", "sesSecretKey", "sesRegion", "sesEndpoint",
  "sesFromEmail", "sesFromName", "smtpHost", "smtpUser", "smtpPass", "smtpFrom", "smtpFromName",
];
const NUMBER_KEYS = ["freeCredits", "creditsPerPurchase", "smtpPort"];

export const onRequestGet = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) return json({ error: { code: "KV_NOT_CONFIGURED", message: "Bind an AGENT_KV namespace to this Pages project." } }, 503);
  if (!(await authorized(request, env))) return json({ error: "unauthorized" }, 401);
  return json({ config: await readConfig(env) });
};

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
  const cfg = await readConfig(env);
  for (const key of STRING_KEYS) {
    if (key in body) cfg[key] = String(body[key] ?? "").trim();
  }
  for (const key of NUMBER_KEYS) {
    if (key in body) {
      const n = Number(body[key]);
      if (Number.isFinite(n)) cfg[key] = Math.max(0, Math.floor(n));
    }
  }
  await env.AGENT_KV.put("admin:config", JSON.stringify(cfg));
  return json({ config: cfg });
};
