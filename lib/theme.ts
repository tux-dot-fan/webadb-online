/**
 * Theme helpers shared by the app-level theme toggle and by window
 * context menus (which can flip the theme without hunting for the
 * toggle in the Settings panel).
 *
 * The storage key and the `<html data-theme>` attribute are the single
 * source of truth — the inline boot script in `app/layout.tsx` reads the
 * same key before React hydrates so there is no light-theme flash.
 */

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "webadb.online:theme";

export function readStoredTheme(): Theme | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}

/** Stored choice > OS preference > light (the documented default). */
export function resolveTheme(): Theme {
  const stored = readStoredTheme();
  if (stored) return stored;
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

/**
 * Apply a theme: flips the `data-theme` attribute (CSS reacts to it)
 * and persists the choice. Storage failures are non-fatal — the visual
 * state still changes for the current session.
 */
export function applyTheme(theme: Theme): void {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", theme);
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* private mode / storage disabled — visual state still applies */
  }
}
