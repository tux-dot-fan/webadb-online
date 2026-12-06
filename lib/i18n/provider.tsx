"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { CATALOGS } from "@/lib/i18n/catalog";
import {
  getLocale,
  getServerLocale,
  initLocale,
  setLocale as setLocaleStore,
  subscribeLocale,
  syncLocaleToUrl,
} from "@/lib/i18n/store";
import { interpolate, lookup, type Vars } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/locales";

export interface I18nContextValue {
  /** The active locale. */
  locale: Locale;
  /**
   * Translate a key, interpolating `{placeholders}`.
   *
   * The key is the English source text, so `t("Cancel")` is already
   * valid English and only the translated locales need a table entry.
   */
  t: (key: string, vars?: Vars) => string;
  /** Switch the language; persists the choice and updates `?lang=`. */
  setLocale: (locale: Locale) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

/**
 * Provides the active locale and the `t()` helper.
 *
 * Mounted once at the top of the tree (see `app/page.tsx`).
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getLocale,
    getServerLocale,
  );

  // Resolve the real locale after mount: the server (and therefore the
  // statically exported HTML) is always English, and switching to the
  // user's language before hydration would mismatch the markup.
  useEffect(() => {
    initLocale();
  }, []);

  // `t` reads the *current* locale from the store at call time instead of
  // closing over the render's `locale`. That keeps its identity stable, so
  // a callback memoised on `t` (or on an empty dependency list) can never
  // end up pinned to the language that was active when it was created.
  const t = useCallback(
    (key: string, vars?: Vars) => {
      const current = getLocale();
      return interpolate(lookup(CATALOGS[current], CATALOGS.en, key), vars);
    },
    [],
  );

  const setLocale = useCallback((next: Locale) => {
    setLocaleStore(next, true);
    syncLocaleToUrl(next);
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({ locale, t, setLocale }),
    [locale, t, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * Read the active locale and the `t()` helper.
 *
 * Falls back to a default (English) translator when used outside the
 * provider, so a component can never crash because of a missing
 * provider — it just renders untranslated text.
 */
export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  const fallbackT = useCallback(
    (key: string, vars?: Vars) =>
      interpolate(lookup(CATALOGS.en, CATALOGS.en, key), vars),
    [],
  );
  if (ctx) return ctx;
  return {
    locale: "en",
    t: fallbackT,
    setLocale: () => {},
  };
}
