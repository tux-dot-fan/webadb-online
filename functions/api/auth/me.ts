import { json, getSession, toPublicUser } from "../../_lib/auth";

export const onRequestGet = async (context: any): Promise<Response> => {
  const { request, env } = context;
  const session = await getSession(request, env);
  if (!session) return json({ user: null });
  return json({ user: toPublicUser(session.user) });
};
