"use client";

/**
 * Desktop-mode context menu policy.
 *
 * In desktop mode the right-click belongs to the app, not to the browser:
 * every window provides its own menu (Terminal has copy/paste/theme, the
 * File Manager has its file actions, …). Leaving the browser's native menu
 * in place makes the app feel like a web page with a window manager bolted
 * on, so we suppress it document-wide.
 *
 * Editable fields keep the native menu — a textarea is the one place where
 * the browser's Cut/Copy/Paste is genuinely the right answer. The same
 * exception covers xterm.js' hidden helper textarea, except that the
 * terminal has its own menu, so it is excluded explicitly.
 */

import { useEffect } from "react";
import { shouldSuppressNativeContextMenu } from "@/lib/context-menu-policy";

export function useDesktopContextMenu(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;

    const onContextMenu = (e: MouseEvent) => {
      if (!shouldSuppressNativeContextMenu(e.target)) return;
      e.preventDefault();
    };

    document.addEventListener("contextmenu", onContextMenu);
    return () => document.removeEventListener("contextmenu", onContextMenu);
  }, [enabled]);
}
