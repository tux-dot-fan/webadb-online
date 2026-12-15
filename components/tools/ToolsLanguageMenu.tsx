"use client";

/**
 * The tools section's language menu.
 *
 * A popup button rather than three links in a row, so the chrome
 * keeps its shape as more locales are added and the languages do not
 * take a third of the bar.
 *
 * The items are still **real links**. Each language is its own URL
 * and its own document — that is the whole point of the tools
 * section's locale model — so the menu cannot swap the text in
 * place. A crawler has to see every language as its own page, and a
 * visitor has to be able to share the exact page they are reading.
 *
 * The menu follows the macOS Big Sur language menu: the native name
 * of every language, the current one marked with a check, and the
 * whole thing reachable from the keyboard.
 */

import { useEffect, useRef, useState } from "react";

import { LOCALES, type Locale } from "@/lib/i18n/locales";

export interface ToolsLanguageMenuProps {
  /** The locale this page is rendered in. */
  locale: Locale;
  /** The accessible name of the button. */
  label: string;
  /** The path of the current page in another locale. */
  pathFor: (locale: Locale) => string;
}

export function ToolsLanguageMenu({
  locale,
  label,
  pathFor,
}: ToolsLanguageMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  const current = LOCALES.find((l) => l.id === locale) ?? LOCALES[0];

  // Close on an outside click or on Escape, like a native menu.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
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

  /** Move the focus to an item in the menu. */
  const focusItem = (index: number) => {
    const items = itemRefs.current.filter(Boolean) as HTMLAnchorElement[];
    if (items.length === 0) return;
    const wrapped = (index + items.length) % items.length;
    items[wrapped]?.focus();
  };

  /** The index of the item that has the focus. */
  const focusedIndex = () =>
    itemRefs.current.findIndex((el) => el === document.activeElement);

  const onMenuKeyDown = (event: React.KeyboardEvent<HTMLUListElement>) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusItem(focusedIndex() + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        focusItem(focusedIndex() - 1);
        break;
      case "Home":
        event.preventDefault();
        focusItem(0);
        break;
      case "End":
        event.preventDefault();
        focusItem(itemRefs.current.length - 1);
        break;
      case "Tab":
        setOpen(false);
        break;
      default:
        break;
    }
  };

  return (
    <div className="tk-langmenu" ref={rootRef}>
      <button
        type="button"
        ref={buttonRef}
        className="tk-langmenu-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            window.setTimeout(() => focusItem(0), 0);
          }
        }}
      >
        <svg
          className="tk-langmenu-globe"
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18" />
        </svg>
        <span className="tk-langmenu-current">{current.native}</span>
        <svg
          className={`tk-langmenu-chevron${open ? " is-open" : ""}`}
          viewBox="0 0 24 24"
          width="10"
          height="10"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <ul
          className="tk-langmenu-pop"
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
        >
          {LOCALES.map((l, index) => (
            <li key={l.id} role="none">
              <a
                ref={(el) => {
                  itemRefs.current[index] = el;
                }}
                role="menuitem"
                className={
                  l.id === locale
                    ? "tk-langmenu-item is-active"
                    : "tk-langmenu-item"
                }
                href={pathFor(l.id as Locale)}
                hrefLang={l.id}
                lang={l.id}
                aria-current={l.id === locale ? "true" : undefined}
                onClick={() => setOpen(false)}
              >
                <span className="tk-langmenu-item-native">{l.native}</span>
                <span className="tk-langmenu-item-label">{l.label}</span>
                {l.id === locale && (
                  <span className="tk-langmenu-check" aria-hidden="true">
                    ✓
                  </span>
                )}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
