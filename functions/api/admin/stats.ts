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

export const onRequestGet = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) return json({ error: { code: "KV_NOT_CONFIGURED", message: "Bind an AGENT_KV namespace to this Pages project." } }, 503);
  if (!(await authorized(request, env))) return json({ error: "unauthorized" }, 401);
  const users: any[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 20; page++) {
    const listed: any = await env.AGENT_KV.list({ prefix: "user:id:", cursor });
    for (const key of listed.keys || []) {
      const meta = key.metadata || {};
      users.push({
        id: String(key.name || "").replace(/^user:id:/, ""),
        email: meta.email || "",
        name: meta.name || "",
        provider: meta.provider || "email",
        createdAt: meta.createdAt || "",
        lastLoginAt: meta.lastLoginAt || "",
        loginCount: Number(meta.loginCount) || 0,
      });
    }
    if (listed.list_complete !== false) break;
    cursor = listed.cursor;
  }
  users.sort((a, b) => String(b.lastLoginAt || b.createdAt).localeCompare(String(a.lastLoginAt || a.createdAt)));
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const stats = {
    totalUsers: users.length,
    googleUsers: users.filter((u) => u.provider === "google").length,
    emailUsers: users.filter((u) => u.provider === "email").length,
    totalLogins: users.reduce((sum, u) => sum + (u.loginCount || 0), 0),
    active7d: users.filter((u) => u.lastLoginAt && now - Date.parse(u.lastLoginAt) <= 7 * day).length,
    new7d: users.filter((u) => u.createdAt && now - Date.parse(u.createdAt) <= 7 * day).length,
  };
  return json({ stats, users: users.slice(0, 200) });
};
