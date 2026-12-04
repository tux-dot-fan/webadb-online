"use client";

/**
 * Probe whether the connected device can run adbd with root permissions.
 *
 * `adb root` is a request to the *device*: adbd answers with one line
 * and, if it agrees, restarts itself as root. The device side gates the
 * request on `ro.debuggable` — a production `user` build refuses it
 * outright — so the button is only worth showing where the request can
 * actually succeed.
 *
 * The probe is one command (`id -u`, `ro.debuggable`, `ro.build.type`)
 * and runs whenever the session changes. It is deliberately cheap: the
 * alternative — offering the button and having it fail — is worse.
 */

import { useEffect, useState } from "react";
import {
  getAdbClient,
  type AdbSession,
  type RootCapability,
} from "@/lib/adb-client";

export type RootCapabilityState =
  | { status: "unknown" }
  | { status: "checking" }
  | { status: "ready"; capability: RootCapability };

export function useRootCapability(session: AdbSession | null): RootCapabilityState {
  const [state, setState] = useState<RootCapabilityState>({ status: "unknown" });

  useEffect(() => {
    if (!session) {
      setState({ status: "unknown" });
      return;
    }
    let cancelled = false;
    setState({ status: "checking" });
    getAdbClient()
      .getRootCapability()
      .then((capability) => {
        if (!cancelled) setState({ status: "ready", capability });
      })
      .catch(() => {
        if (!cancelled) {
          setState({
            status: "ready",
            capability: {
              kind: "impossible",
              reason: "could not read the device properties",
              hasSu: false,
            },
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  return state;
}
