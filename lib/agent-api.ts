/** Base URL of the hosted Agent backend (local service behind cloudflared). */
export const AGENT_API_BASE =
  process.env.NEXT_PUBLIC_AGENT_API_BASE || "https://agent.webadb.online";

export function agentApiUrl(path: string): string {
  return `${AGENT_API_BASE.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}
