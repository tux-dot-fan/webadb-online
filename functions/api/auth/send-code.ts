import { json, readJson, getUserByEmail, randomToken, sha256Hex } from "../../_lib/auth";
import { sendVerificationCode } from "../../_lib/mail";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_TTL_SECONDS = 10 * 60;
const RESEND_COOLDOWN_SECONDS = 60;

export const onRequestPost = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (!env.AGENT_KV) return json({ error: "Authentication storage is not configured." }, 503);
  const body = await readJson(request);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(email)) return json({ error: "Please enter a valid email address." }, 400);
  const existing = await getUserByEmail(env, email);
  if (existing) return json({ error: "An account with this email already exists." }, 409);

  const cooldownKey = `auth:code:cooldown:${email}`;
  if (await env.AGENT_KV.get(cooldownKey)) {
    return json({ error: "Please wait a moment before requesting another code." }, 429);
  }

  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const code = String((((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0) % 1000000).padStart(6, "0");
  const salt = randomToken(8);
  const record = {
    hash: await sha256Hex(`${email}:${code}:${salt}`),
    salt,
    attempts: 0,
    expiresAt: Date.now() + CODE_TTL_SECONDS * 1000,
  };
  await env.AGENT_KV.put(`auth:code:register:${email}`, JSON.stringify(record), { expirationTtl: CODE_TTL_SECONDS });
  try {
    await sendVerificationCode(env, email, code);
  } catch (e) {
    await env.AGENT_KV.delete(`auth:code:register:${email}`);
    return json({ error: e instanceof Error ? e.message : "Could not send verification email." }, 502);
  }
  await env.AGENT_KV.put(cooldownKey, "1", { expirationTtl: RESEND_COOLDOWN_SECONDS });
  return json({ ok: true, expiresIn: CODE_TTL_SECONDS, resendAfter: RESEND_COOLDOWN_SECONDS });
};
