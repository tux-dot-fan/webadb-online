/** Shared auth helpers for Cloudflare Pages Functions (KV-backed users/sessions). */

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  picture: string;
  provider: "email" | "google";
  createdAt: string;
  lastLoginAt: string;
  loginCount: number;
}

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });

export async function readJson(request: Request): Promise<any> {
  try {
    const data = await request.json();
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function randomToken(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashPassword(password: string, saltHex?: string): Promise<{ salt: string; hash: string }> {
  const salt = saltHex || randomToken(16);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromHex(salt) as unknown as BufferSource, iterations: 100000 },
    key,
    256,
  );
  return { salt, hash: toHex(bits) };
}

export async function verifyPassword(password: string, salt: string, hash: string): Promise<boolean> {
  const actual = await hashPassword(password, salt);
  if (actual.hash.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.hash.length; i++) {
    diff |= actual.hash.charCodeAt(i) ^ hash.charCodeAt(i);
  }
  return diff === 0;
}

export function getCookie(request: Request, name: string): string {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return "";
}

export const SESSION_COOKIE = "webadb_session";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export interface StoredUser extends PublicUser {
  passwordSalt?: string;
  passwordHash?: string;
  googleSub?: string;
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    picture: user.picture,
    provider: user.provider,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    loginCount: user.loginCount,
  };
}

export async function getUserById(env: any, id: string): Promise<StoredUser | null> {
  const raw = await env.AGENT_KV.get(`user:id:${id}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export async function getUserByEmail(env: any, email: string): Promise<StoredUser | null> {
  const id = await env.AGENT_KV.get(`user:email:${email.toLowerCase()}`);
  if (!id) return null;
  return getUserById(env, id);
}

export async function getUserByGoogle(env: any, sub: string): Promise<StoredUser | null> {
  const id = await env.AGENT_KV.get(`user:google:${sub}`);
  if (!id) return null;
  return getUserById(env, id);
}

export async function saveUser(env: any, user: StoredUser): Promise<void> {
  const metadata = {
    email: user.email,
    name: user.name,
    provider: user.provider,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    loginCount: user.loginCount,
  };
  await env.AGENT_KV.put(`user:id:${user.id}`, JSON.stringify(user), { metadata });
}

export async function createUser(
  env: any,
  data: {
    email: string;
    name?: string;
    picture?: string;
    provider: "email" | "google";
    passwordSalt?: string;
    passwordHash?: string;
    googleSub?: string;
  },
): Promise<StoredUser> {
  const now = new Date().toISOString();
  const user: StoredUser = {
    id: crypto.randomUUID(),
    email: data.email.toLowerCase(),
    name: data.name || data.email.split("@")[0],
    picture: data.picture || "",
    provider: data.provider,
    createdAt: now,
    lastLoginAt: now,
    loginCount: 1,
    passwordSalt: data.passwordSalt,
    passwordHash: data.passwordHash,
    googleSub: data.googleSub,
  };
  await env.AGENT_KV.put(`user:email:${user.email}`, user.id);
  if (data.googleSub) await env.AGENT_KV.put(`user:google:${data.googleSub}`, user.id);
  await saveUser(env, user);
  return user;
}

export async function touchLogin(env: any, user: StoredUser): Promise<StoredUser> {
  const updated: StoredUser = {
    ...user,
    lastLoginAt: new Date().toISOString(),
    loginCount: (user.loginCount || 0) + 1,
  };
  await saveUser(env, updated);
  return updated;
}

export async function createSession(env: any, user: StoredUser): Promise<string> {
  const token = randomToken(32);
  await env.AGENT_KV.put(
    `auth:session:${token}`,
    JSON.stringify({ userId: user.id, email: user.email, createdAt: Date.now() }),
    { expirationTtl: SESSION_TTL_SECONDS },
  );
  return token;
}

export async function getSession(request: Request, env: any): Promise<{ token: string; user: StoredUser } | null> {
  if (!env.AGENT_KV) return null;
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const raw = await env.AGENT_KV.get(`auth:session:${token}`);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as { userId?: string };
    if (!session.userId) return null;
    const user = await getUserById(env, session.userId);
    if (!user) return null;
    return { token, user };
  } catch {
    return null;
  }
}

export async function loadAuthConfig(env: any): Promise<any> {
  const cfg: any = {
    googleClientId: env.GOOGLE_CLIENT_ID || "",
  };
  if (env.AGENT_KV) {
    try {
      const raw = await env.AGENT_KV.get("admin:config");
      if (raw) Object.assign(cfg, JSON.parse(raw));
    } catch {}
  }
  return cfg;
}
