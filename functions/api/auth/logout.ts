import { json, clearSessionCookie, getCookie, getSession, SESSION_COOKIE } from "../../_lib/auth";

export const onRequestPost = async (context: any): Promise<Response> => {
  const { request, env } = context;
  if (env.AGENT_KV) {
    const token = getCookie(request, SESSION_COOKIE) || (await getSession(request, env))?.token || "";
    if (token) await env.AGENT_KV.delete(`auth:session:${token}`);
  }
  return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
};
