import {
  json, readJson, loadAuthConfig, getUserByGoogle, getUserByEmail,
  createUser, saveUser, touchLogin, createSession, sessionCookie, toPublicUser,
} from "../../_lib/auth";

export const onRequestPost = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) return json({ error: "Authentication storage is not configured." }, 503);
  const body = await readJson(request);
  const credential = typeof body.credential === "string" ? body.credential : "";
  if (!credential) return json({ error: "Missing Google credential." }, 400);
  const cfg = await loadAuthConfig(env);
  const clientId = String(cfg.googleClientId || "").trim();
  if (!clientId) return json({ error: "Google sign-in is not configured yet." }, 503);
  let info: any;
  try {
    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!res.ok) return json({ error: "Google sign-in token is invalid." }, 401);
    info = await res.json();
  } catch (e) {
    return json({ error: `Could not verify Google sign-in: ${e instanceof Error ? e.message : String(e)}` }, 502);
  }
  if (String(info.aud || "") !== clientId) return json({ error: "Google client ID mismatch." }, 401);
  if (String(info.email_verified) !== "true") return json({ error: "Google email is not verified." }, 401);
  if (!info.sub || !info.email) return json({ error: "Google account is missing email." }, 401);
  if (info.exp && Number(info.exp) * 1000 < Date.now()) return json({ error: "Google token expired." }, 401);

  let user = await getUserByGoogle(env, String(info.sub));
  if (!user) {
    const byEmail = await getUserByEmail(env, String(info.email));
    if (byEmail) {
      byEmail.googleSub = String(info.sub);
      if (!byEmail.picture && info.picture) byEmail.picture = String(info.picture);
      await env.AGENT_KV.put(`user:google:${String(info.sub)}`, byEmail.id);
      await saveUser(env, byEmail);
      user = byEmail;
    } else {
      user = await createUser(env, {
        email: String(info.email),
        name: String(info.name || ""),
        picture: String(info.picture || ""),
        provider: "google",
        googleSub: String(info.sub),
      });
    }
  }
  const updated = await touchLogin(env, user);
  const token = await createSession(env, updated);
  return json({ user: toPublicUser(updated) }, 200, { "Set-Cookie": sessionCookie(token) });
};
