"use client";

/**
 * Subscribe to the client's root-mode flag.
 *
 * The flag lives on the singleton `AdbClient` next to the connection
 * state and is announced through the same listener set, so a component
 * that already reacts to "connected" also reacts to "root on".
 */

import { useSyncExternalStore } from "react";
import { getAdbClient } from "@/lib/adb-client";
import type { RootVia } from "@/lib/root-mode";

export interface RootModeState {
  active: boolean;
  via: RootVia | null;
}

const OFF: RootModeState = { active: false, via: null };

export function useRootMode(): RootModeState {
  const subscribe = (cb: () => void) => {
    if (typeof window === "undefined") return () => {};
    return getAdbClient().subscribe(() => cb());
  };
  const getSnapshot = (): RootModeState => {
    if (typeof window === "undefined") return OFF;
    return getAdbClient().getRootMode();
  };
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
