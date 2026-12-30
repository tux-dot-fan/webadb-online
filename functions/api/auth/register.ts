import {
  json, readJson, hashPassword, getUserByEmail, createUser,
  createSession, sessionCookie, toPublicUser, sha256Hex,
} from "../../_lib/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const onRequestPost = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) return json({ error: "Authentication storage is not configured." }, 503);
  const body = await readJson(request);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  if (!EMAIL_RE.test(email)) return json({ error: "Please enter a valid email address." }, 400);
  if (password.length < 8) return json({ error: "Password must be at least 8 characters." }, 400);
  if (password.length > 200) return json({ error: "Password is too long." }, 400);
  const existing = await getUserByEmail(env, email);
  if (existing) return json({ error: "An account with this email already exists." }, 409);

  const codeKey = `auth:code:register:${email}`;
  const rawRecord = await env.AGENT_KV.get(codeKey);
  if (!rawRecord) return json({ error: "Please request a verification code first." }, 400);
  let record: { hash: string; salt: string; attempts: number; expiresAt: number };
  try {
    record = JSON.parse(rawRecord);
  } catch {
    await env.AGENT_KV.delete(codeKey);
    return json({ error: "Verification code is invalid or expired." }, 400);
  }
  if (Date.now() > Number(record.expiresAt || 0)) {
    await env.AGENT_KV.delete(codeKey);
    return json({ error: "Verification code expired. Please request a new one." }, 400);
  }
  if (Number(record.attempts || 0) >= 5) {
    await env.AGENT_KV.delete(codeKey);
    return json({ error: "Too many attempts. Please request a new code." }, 400);
  }
  const actualHash = await sha256Hex(`${email}:${code}:${record.salt}`);
  if (actualHash !== record.hash) {
    record.attempts = Number(record.attempts || 0) + 1;
    await env.AGENT_KV.put(codeKey, JSON.stringify(record), {
      expirationTtl: Math.max(60, Math.ceil((Number(record.expiresAt) - Date.now()) / 1000)),
    });
    return json({ error: "Verification code is incorrect." }, 400);
  }
  await env.AGENT_KV.delete(codeKey);
  await env.AGENT_KV.delete(`auth:code:cooldown:${email}`);

  const { salt, hash } = await hashPassword(password);
  const user = await createUser(env, {
    email,
    name,
    provider: "email",
    passwordSalt: salt,
    passwordHash: hash,
  });
  const token = await createSession(env, user);
  return json({ user: toPublicUser(user) }, 200, { "Set-Cookie": sessionCookie(token) });
};
