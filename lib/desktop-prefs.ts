// Desktop-level user preferences (not per-app registry overrides).

import { notifyPrefsChanged } from "@/lib/app-registry";

const DOCK_AUTO_HIDE_KEY = "webadb.desktop.dockAutoHide";

/** Hide the Dock when a visible window overlaps it. Default: on. */
export function loadDockAutoHide(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(DOCK_AUTO_HIDE_KEY) !== "0";
  } catch {
    return true;
  }
}

export function saveDockAutoHide(enabled: boolean): void {
  try {
    localStorage.setItem(DOCK_AUTO_HIDE_KEY, enabled ? "1" : "0");
  } catch {
    /* storage unavailable */
  }
  notifyPrefsChanged();
}
