"use client";

import { createContext, useContext } from "react";

export interface WindowChromeInfo {
  windowId: string;
  focused: boolean;
  maximized: boolean;
}

/**
 * Lets an app panel render its own actions into its window's titlebar
 * (or the global topbar when that window is maximized and focused).
 */
export const WindowChromeContext = createContext<WindowChromeInfo | null>(null);

export function useWindowChrome(): WindowChromeInfo | null {
  return useContext(WindowChromeContext);
}
