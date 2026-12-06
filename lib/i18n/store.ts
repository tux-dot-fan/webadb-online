/**
 * Locale store — a tiny external store mirroring `lib/theme.ts`.
 *
 * React reads it through `useSyncExternalStore` (see `provider.tsx`), so
 * any module can change the language without prop drilling. The server
 * snapshot is always the default locale, which keeps the statically
 * exported HTML and the first client render identical (no hydration
 * mismatch); the real locale is applied right after mount.
 */

import {
  applyLocale,
  DEFAULT_LOCALE,
  LOCALES,
  resolveLocale,
  type Locale,
} from "@/lib/i18n/locales";

let current: Locale = DEFAULT_LOCALE;

const listeners = new Set<() => void>();

/** Current locale. Always the default until `initLocale()` runs. */
export function getLocale(): Locale {
  return current;
}

/** Server snapshot — must be stable and identical to the SSR output. */
export function getServerLocale(): Locale {
  return DEFAULT_LOCALE;
}

/** Subscribe to locale changes. Returns an unsubscribe function. */
export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(): void {
  for (const listener of listeners) listener();
}

/** Change the locale and (optionally) remember the choice. */
export function setLocale(locale: Locale, persist = true): void {
  current = locale;
  applyLocale(locale, persist);
  emit();
}

/** Match a `?lang=` value against the known locale ids, leniently. */
export function parseLocaleParam(value: string): Locale | null {
  const wanted = value.trim().toLowerCase();
  if (!wanted) return null;
  for (const l of LOCALES) {
    const id = l.id.toLowerCase();
    if (id === wanted) return l.id;
    // "zh" matches "zh-CN"; "zh-cn" matches "zh-CN".
    if (id.split("-")[0] === wanted.split("-")[0]) return l.id;
  }
  return null;
}

/**
 * Resolve the locale to use on boot and apply it.
 *
 * Order: explicit `?lang=` query parameter > stored user choice >
 * browser preference > English.
 *
 * The query parameter wins because it is the only way to express "show
 * me this language" in a shareable link, and the language switcher
 * writes it to the URL.
 */
export function initLocale(): Locale {
  let locale = resolveLocale();
  let persist = false;

  if (typeof window !== "undefined") {
    try {
      const param = new URLSearchParams(window.location.search).get("lang");
      const fromParam = param ? parseLocaleParam(param) : null;
      if (fromParam) {
        locale = fromParam;
        persist = true; // an explicit ?lang= is a deliberate choice
      }
    } catch {
      /* malformed URL — fall through to the normal resolution */
    }
  }

  current = locale;
  applyLocale(locale, persist);
  emit();
  return locale;
}

/** Rewrite the `lang` query parameter so the current view is shareable. */
export function syncLocaleToUrl(locale: Locale): void {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    if (locale === DEFAULT_LOCALE) {
      url.searchParams.delete("lang");
    } else {
      url.searchParams.set("lang", locale);
    }
    window.history.replaceState(null, "", url.toString());
  } catch {
    /* history API unavailable — the locale still applies */
  }
}
