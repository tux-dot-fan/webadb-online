/**
 * Locale registry + persistence for webadb.online.
 *
 * Mirrors `lib/theme.ts` exactly: the storage key and the
 * `<html data-locale>` attribute are the single source of truth, and the
 * inline boot script in `app/layout.tsx` reads the same key before
 * React hydrates so the page never paints in the wrong language.
 *
 * Why client-side switching rather than locale-prefixed routes: the
 * site is a Next.js *static export* deployed as one Cloudflare Pages
 * project, and the Hexo blog lives under `/blog/` in the same origin.
 * Locale-prefixed routing would need a second export tree per locale
 * and would have to special-case the blog prefix. Client-side
 * switching keeps one build, one origin and one canonical URL.
 *
 * Consequence: the statically exported HTML is always English (good —
 * that is what crawlers index), and the chosen locale is applied right
 * after hydration.
 */

export const LOCALES = [
  { id: "en", label: "English", native: "English" },
  { id: "zh-CN", label: "Chinese (Simplified)", native: "简体中文" },
  { id: "ja", label: "Japanese", native: "日本語" },
  { id: "ko", label: "Korean", native: "한국어" },
  { id: "ru", label: "Russian", native: "Русский" },
  { id: "es", label: "Spanish", native: "Español" },
  { id: "pt-BR", label: "Portuguese (Brazil)", native: "Português (Brasil)" },
  { id: "de", label: "German", native: "Deutsch" },
] as const;

export type Locale = (typeof LOCALES)[number]["id"];

export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_STORAGE_KEY = "webadb.online:locale";

/** Narrow an arbitrary string to a known locale id. */
export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" &&
    (LOCALES as readonly { id: string }[]).some((l) => l.id === value)
  );
}

/** The locale the user explicitly picked, if any. */
export function readStoredLocale(): Locale | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const v = localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * Best guess at the language the user wants.
 *
 * Stored choice wins, then the browser's preference list (so
 * `zh-CN` matches `zh-Hans-CN` and `ja-JP` matches `ja`), then the
 * default.
 */
export function resolveLocale(): Locale {
  const stored = readStoredLocale();
  if (stored) return stored;

  if (typeof navigator !== "undefined") {
    const prefs: readonly string[] =
      navigator.languages?.length > 0
        ? navigator.languages
        : [navigator.language].filter(Boolean);
    for (const pref of prefs) {
      if (!pref) continue;
      const lower = pref.toLowerCase();
      // Exact match first ("zh-CN").
      for (const l of LOCALES) {
        if (l.id.toLowerCase() === lower) return l.id;
      }
      // Then the primary subtag ("zh", "ja", "en").
      const primary = lower.split("-")[0];
      for (const l of LOCALES) {
        if (l.id.toLowerCase().split("-")[0] === primary) return l.id;
      }
    }
  }
  return DEFAULT_LOCALE;
}

/**
 * Apply a locale to the document and remember the choice.
 *
 * `persist` is false when the locale was merely *detected* — we don't
 * want to freeze an auto-detected language forever and stop following
 * the browser when the user changes it.
 */
export function applyLocale(locale: Locale, persist = true): void {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("lang", locale);
    document.documentElement.setAttribute("data-locale", locale);
  }
  if (!persist) return;
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    /* private mode / storage disabled — the locale still applies */
  }
}

/** The native (endonym) name of a locale, for the language switcher. */
export function localeNativeName(locale: Locale): string {
  return LOCALES.find((l) => l.id === locale)?.native ?? locale;
}

/** Open Graph locale code ("en_US" style) for a site locale. */
export function localeOgCode(locale: Locale): string {
  switch (locale) {
    case "zh-CN": return "zh_CN";
    case "ja": return "ja_JP";
    case "ko": return "ko_KR";
    case "ru": return "ru_RU";
    case "es": return "es_ES";
    case "pt-BR": return "pt_BR";
    case "de": return "de_DE";
    default: return "en_US";
  }
}
