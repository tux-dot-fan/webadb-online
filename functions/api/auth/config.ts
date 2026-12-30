import { json, loadAuthConfig } from "../../_lib/auth";

export const onRequestGet = async (context: any): Promise<Response> => {
  const { env } = context;
  const cfg = await loadAuthConfig(env);
  return json({ googleClientId: cfg.googleClientId || "", kvReady: Boolean(env.AGENT_KV) });
};
