import {
  json, readJson, getUserByEmail, verifyPassword, touchLogin,
  createSession, sessionCookie, toPublicUser,
} from "../../_lib/auth";

export const onRequestPost = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) return json({ error: "Authentication storage is not configured." }, 503);
  const body = await readJson(request);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) return json({ error: "Email and password are required." }, 400);
  const user = await getUserByEmail(env, email);
  if (!user || !user.passwordSalt || !user.passwordHash) {
    return json({ error: "Incorrect email or password." }, 401);
  }
  const ok = await verifyPassword(password, user.passwordSalt, user.passwordHash);
  if (!ok) return json({ error: "Incorrect email or password." }, 401);
  const updated = await touchLogin(env, user);
  const token = await createSession(env, updated);
  return json({ user: toPublicUser(updated) }, 200, { "Set-Cookie": sessionCookie(token) });
};
