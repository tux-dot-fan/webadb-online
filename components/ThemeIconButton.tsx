"use client";

/**
 * The theme toggle, as an icon.
 *
 * A 42×24 pill with a knob in it is a *switch*, and a switch in a
 * navigation bar is a lot of chrome for a binary choice — it is
 * wider than the language menu and reads as a settings control rather
 * than a button. An icon button says the same thing in a quarter of
 * the width.
 *
 * Which icon
 * ----------
 * The icon shows the **current** appearance: a sun in light mode, a
 * moon in dark mode. The button's label says what pressing it will
 * do, so the two do not have to agree.
 *
 * The icons are inline SVG rather than emoji: an emoji renders in
 * the system font's colour, which ignores the theme and looks wrong
 * on a dark toolbar.
 *
 * The theme itself
 * ----------------
 * The boot script in the layout sets `data-theme` on <html> before
 * the first paint, so the page never flashes. The state here starts
 * as "light" on purpose — the same shape the app's own ThemeToggle
 * uses — and catches up on the next tick.
 */

import { useEffect, useState } from "react";

import { applyTheme, resolveTheme, type Theme } from "@/lib/theme";

export interface ThemeIconButtonProps {
  /** The label for the light theme, shown while dark. */
  lightLabel: string;
  /** The label for the dark theme, shown while light. */
  darkLabel: string;
  /** Extra classes for the button. */
  className?: string;
}

/** The sun. */
function SunIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.2v2.1M12 19.7v2.1M4.6 4.6l1.5 1.5M17.9 17.9l1.5 1.5M2.2 12h2.1M19.7 12h2.1M6.1 17.9l-1.5 1.5M19.4 4.6l-1.5 1.5" />
    </svg>
  );
}

/** The moon. */
function MoonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7z" />
    </svg>
  );
}

export function ThemeIconButton({
  lightLabel,
  darkLabel,
  className,
}: ThemeIconButtonProps) {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    setTheme(resolveTheme());
  }, []);

  const isDark = theme === "dark";
  const label = isDark ? lightLabel : darkLabel;

  return (
    <button
      type="button"
      className={className ? `tk-theme-icon ${className}` : "tk-theme-icon"}
      aria-label={label}
      title={label}
      onClick={() => {
        const next: Theme = isDark ? "light" : "dark";
        setTheme(next);
        applyTheme(next);
      }}
    >
      {isDark ? <MoonIcon /> : <SunIcon />}
    </button>
  );
}
