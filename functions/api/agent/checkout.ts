/** POST /api/agent/checkout { clientId } → Stripe Checkout session or external URL. */
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

async function loadConfig(env: any): Promise<any> {
  const cfg: any = {};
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
  let body: any = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: { code: "BAD_REQUEST", message: "Invalid JSON body." } }, 400);
  }
  const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
  if (!clientId) return json({ error: { code: "NO_CLIENT", message: "Missing clientId." } }, 400);
  const cfg = await loadConfig(env);

  if (cfg.stripeSecretKey && cfg.stripePriceId) {
    const origin = new URL(request.url).origin;
    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set("success_url", `${origin}/?agentCredits=success`);
    params.set("cancel_url", `${origin}/`);
    params.set("line_items[0][price]", cfg.stripePriceId);
    params.set("line_items[0][quantity]", "1");
    params.set("client_reference_id", clientId);
    params.set("metadata[clientId]", clientId);
    const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.stripeSecretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });
    const data: any = await stripeRes.json().catch(() => ({}));
    if (!stripeRes.ok || !data.url) {
      return json(
        { error: { code: "CHECKOUT_FAILED", message: data?.error?.message || "Could not create checkout session." } },
        502,
      );
    }
    return json({ url: data.url, provider: "stripe" });
  }

  if (cfg.checkoutUrl) {
    const url = new URL(cfg.checkoutUrl);
    url.searchParams.set("client_reference_id", clientId);
    return json({ url: url.toString(), provider: "external" });
  }
  return json({ error: { code: "NOT_CONFIGURED", message: "Payments are not configured yet." } }, 503);
};
