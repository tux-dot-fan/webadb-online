/** Base URL for the hosted Agent backend. Defaults to the same Cloudflare
 * Pages site (Functions under /api/agent*). Set NEXT_PUBLIC_AGENT_API_BASE
 * to point at a separate Worker or preview deployment if needed. */
export const AGENT_API_BASE = process.env.NEXT_PUBLIC_AGENT_API_BASE || "";

export function agentApiUrl(path: string): string {
  return `${AGENT_API_BASE.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}
