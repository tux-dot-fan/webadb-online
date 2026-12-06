"use client";

/**
 * Theme toggle for webadb.online.
 *
 * Behavior:
 *   - First load: read the user's previously-chosen theme from localStorage.
 *     If absent, follow the OS preference (`prefers-color-scheme: dark`).
 *     If neither, fall back to light (the documented default for this app).
 *   - Subsequent loads: restore the stored choice, regardless of the OS
 *     preference — the OS theme can flip on time-of-day and we don't want
 *     the site to silently switch on a user mid-session.
 *   - On toggle: write the choice to localStorage AND flip the
 *     `data-theme` attribute on `<html>`. CSS uses `:root[data-theme="dark"]`
 *     to override the light defaults.
 *
 * Why an inline script in layout.tsx sets the attribute BEFORE React
 * hydrates: without it, the page renders in light theme for ~100 ms and
 * then snaps to dark on mount, producing a visible "flash". The inline
 * script reads the same key and applies it synchronously during parsing.
 *
 * Renders an iOS-style switch (.toggle + .toggle-knob) so it visually
 * matches the other toggles in the Settings panel.
 */

import { useEffect, useState } from "react";
import { applyTheme, resolveTheme, type Theme } from "@/lib/theme";
import { useI18n } from "@/lib/i18n/provider";

export type { Theme };

export function ThemeToggle() {
  const { t } = useI18n();
  // Render the same switch on first paint to avoid hydration mismatch;
  // the actual state catches up on the next tick. This is intentional —
  // the inline boot script in layout.tsx has already applied the right
  // `data-theme` attribute by the time the user sees the toggle, so any
  // visual mismatch between the switch and the page is sub-frame.
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    setTheme(resolveTheme());
  }, []);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    // `applyTheme` writes both the `data-theme` attribute and the
    // localStorage key — the same code path the window context menus use.
    applyTheme(next);
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={(isDark ? t("Switch to light theme") : t("Switch to dark theme"))}
      title={(isDark ? t("Switch to light theme") : t("Switch to dark theme"))}
      // Use the shared `.toggle` iOS-style switch styling so the theme
      // picker matches every other toggle in the Settings panel. The
      // `aria-checked` state matches the resolved theme.
      className="toggle"
      role="switch"
      aria-checked={isDark}
    >
      <span className="toggle-knob" />
    </button>
  );
}