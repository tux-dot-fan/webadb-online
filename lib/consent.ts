/**
 * Cookie / analytics consent storage.
 *
 * The key is intentionally namespaced with the site origin. It is shared
 * by the main app and the tools mini-site because both are served from
 * webadb.online and both load the same Google Analytics / PostHog project.
 */

export const CONSENT_STORAGE_KEY = "webadb.online:consent";
export const CONSENT_EVENT = "webadb:consent";
export const OPEN_CONSENT_EVENT = "webadb:open-consent";

export type ConsentValue = "accepted" | "rejected";

export function readConsent(): ConsentValue | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return null;
  }
}

export function writeConsent(value: ConsentValue): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, value);
  } catch {
    /* private mode / storage disabled — still update the in-page state */
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
}

/** Used by the footer "Cookie settings" link and the legal pages. */
export function openConsentSettings(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(OPEN_CONSENT_EVENT));
}
