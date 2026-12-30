/**
 * POST /api/agent/checkout  { clientId }
 * Creates a Stripe Checkout session (or returns AGENT_CHECKOUT_URL).
 * Env: STRIPE_SECRET_KEY, STRIPE_PRICE_ID, AGENT_CHECKOUT_URL (fallback)
 */
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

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

  if (env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID) {
    const origin = new URL(request.url).origin;
    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set("success_url", `${origin}/?agentCredits=success`);
    params.set("cancel_url", `${origin}/`);
    params.set("line_items[0][price]", env.STRIPE_PRICE_ID);
    params.set("line_items[0][quantity]", "1");
    params.set("client_reference_id", clientId);
    params.set("metadata[clientId]", clientId);
    const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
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

  if (env.AGENT_CHECKOUT_URL) {
    const url = new URL(env.AGENT_CHECKOUT_URL);
    url.searchParams.set("client_reference_id", clientId);
    return json({ url: url.toString(), provider: "external" });
  }
  return json(
    { error: { code: "NOT_CONFIGURED", message: "Payments are not configured yet." } },
    503,
  );
};
