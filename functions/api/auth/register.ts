import {
  json, readJson, hashPassword, getUserByEmail, createUser,
  createSession, sessionCookie, toPublicUser,
} from "../../_lib/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const onRequestPost = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) return json({ error: "Authentication storage is not configured." }, 503);
  const body = await readJson(request);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  if (!EMAIL_RE.test(email)) return json({ error: "Please enter a valid email address." }, 400);
  if (password.length < 8) return json({ error: "Password must be at least 8 characters." }, 400);
  if (password.length > 200) return json({ error: "Password is too long." }, 400);
  const existing = await getUserByEmail(env, email);
  if (existing) return json({ error: "An account with this email already exists." }, 409);
  const { salt, hash } = await hashPassword(password);
  const user = await createUser(env, { email, name, provider: "email", passwordSalt: salt, passwordHash: hash });
  const token = await createSession(env, user);
  return json({ user: toPublicUser(user) }, 200, { "Set-Cookie": sessionCookie(token) });
};
