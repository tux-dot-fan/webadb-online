"use client";

/**
 * Language switcher for webadb.online.
 *
 * The site ships one static export for every language (see
 * `lib/i18n/locales.ts` for why), so switching the language is a
 * client-side state change rather than a navigation. The switcher
 * writes the choice to localStorage *and* to the `?lang=` query
 * parameter, which makes the current view shareable.
 *
 * The dropdown follows the macOS Big Sur language menu: a compact
 * popover with the native name of every language, the current one
 * marked with a checkmark, and the whole thing keyboard accessible.
 */

import { useEffect, useRef, useState } from "react";

import { LOCALES, type Locale } from "@/lib/i18n/locales";
import { useI18n } from "@/lib/i18n/provider";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  // Close on an outside click or Escape, like a native menu.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const current = LOCALES.find((l) => l.id === locale) ?? LOCALES[0];

  return (
    <div className="lang-switcher" ref={rootRef}>
      <button
        type="button"
        ref={buttonRef}
        className="lang-switcher-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("Language")}
        title={t("Language")}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="lang-switcher-globe" aria-hidden="true">
          🌐
        </span>
        <span className="lang-switcher-current">{current.native}</span>
      </button>

      {open && (
        <ul className="lang-switcher-menu" role="menu">
          {LOCALES.map((l) => (
            <li key={l.id} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={l.id === locale}
                className={
                  l.id === locale
                    ? "lang-switcher-item is-active"
                    : "lang-switcher-item"
                }
                onClick={() => {
                  setLocale(l.id as Locale);
                  setOpen(false);
                }}
              >
                <span className="lang-switcher-item-native">{l.native}</span>
                <span className="lang-switcher-item-label">{l.label}</span>
                {l.id === locale && (
                  <span className="lang-switcher-check" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
