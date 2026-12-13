/**
 * PostHog event tracking for the tools section.
 *
 * The site loads PostHog through the official HTML snippet (see
 * `app/layout.tsx`), which installs a stub on `window.posthog` before
 * the SDK finishes loading. The stub queues calls and replays them once
 * `array.js` arrives, so a capture call made during the first paint is
 * not lost — there is no need to wait for `__loaded`.
 *
 * Everything here is best-effort: analytics must never break the tool.
 * A blocked CDN, an ad blocker, or a browser that throws on
 * `window.posthog` all have to leave the page fully functional.
 */

interface PostHogStub {
  capture?: (event: string, properties?: Record<string, unknown>) => void;
}

function posthog(): PostHogStub | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { posthog?: PostHogStub }).posthog;
}

/**
 * Record a tool event.
 *
 * `props` should stay small and non-identifying: the tool runs against
 * a real device, so package names and device details are deliberately
 * NOT sent. What is sent is the shape of the interaction — which tool,
 * which action, how many items — which is what the product questions
 * ("do people actually use the uninstaller?") need.
 */
export function trackToolEvent(
  event: string,
  props?: Record<string, string | number | boolean>,
): void {
  try {
    posthog()?.capture?.(event, props);
  } catch {
    /* analytics must never break the page */
  }
}
