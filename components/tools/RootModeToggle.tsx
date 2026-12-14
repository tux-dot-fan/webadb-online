"use client";

/**
 * The root-mode switch.
 *
 * Root mode is a property of the **session**, not of a panel: while it
 * is on, every shell command and every file operation goes through
 * `su`. So the switch belongs to the chrome, where it applies to every
 * tool at once — and it is repeated in the panels that need root, so
 * the user does not have to go looking for it.
 *
 * Why the button is sometimes missing
 * -----------------------------------
 * A production phone refuses `adb root`, so there is nothing to offer
 * there — but most rooted phones have a `su` binary instead, which is
 * a different door. The switch is therefore shown when the device can
 * grant root **either** way.
 *
 * The other half of the story
 * --------------------------
 * A button that is hidden is a dead end: the panel says "this needs
 * root", the button is not there, and the user has no idea why. So the
 * panel variant says *why* the switch is missing — "this phone cannot
 * grant root" — rather than showing nothing.
 *
 * The prompt on the phone
 * -----------------------
 * The first `su` call is what raises the permission dialog on the
 * phone. That is why the switch asks for root when it is clicked and
 * not when the page loads: the dialog then appears because the user
 * asked for it.
 */

import { useCallback, useEffect, useState } from "react";

import { getAdbClient } from "@/lib/adb-client";
import { useAdbSession } from "@/lib/use-adb";
import { useRootCapability } from "@/lib/use-root-capability";
import { useRootMode } from "@/lib/use-root-mode";
import type { ToolsMessages } from "@/lib/tools/messages";
import { rootToggleVisibility } from "@/lib/tools/root-toggle";

export interface RootModeToggleProps {
  /** The message catalogue. */
  messages: ToolsMessages["common"]["root"];
  /**
   * The compact form puts the switch next to the theme toggle in the
   * chrome; the plain form puts it in a panel, with the failure
   * message underneath.
   */
  variant?: "compact" | "plain";
}

export function RootModeToggle({ messages: m, variant = "plain" }: RootModeToggleProps) {
  const session = useAdbSession();
  const rootMode = useRootMode();
  const capability = useRootCapability(session);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const canGrantRoot =
    capability.status === "ready" &&
    (capability.capability.kind !== "impossible" || capability.capability.hasSu);

  /**
   * A phone whose adbd already runs as root is in root mode whether or
   * not anyone said so. Mark it, so the switch does not claim root is
   * off on a device where every command already runs as uid 0.
   */
  useEffect(() => {
    if (!session || rootMode.active) return;
    if (capability.status !== "ready") return;
    if (capability.capability.kind !== "already-root") return;
    void getAdbClient().enableRootMode();
  }, [session, capability, rootMode.active]);

  const toggle = useCallback(async () => {
    setMessage(null);
    if (rootMode.active) {
      getAdbClient().disableRootMode();
      setMessage(m.off);
      return;
    }
    setBusy(true);
    try {
      const result = await getAdbClient().enableRootMode();
      setMessage(result.ok ? m.on : result.message);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [m, rootMode.active]);

  const visibility = rootToggleVisibility({
    connected: !!session,
    rootOn: rootMode.active,
    canGrantRoot,
  });

  if (visibility === "hidden") return null;

  // The device cannot grant root: say so, instead of showing a button
  // that cannot work.
  if (visibility === "unavailable") {
    if (variant === "compact") return null;
    return (
      <span className="tk-root-toggle is-plain">
        <span className="tk-root-btn is-disabled" aria-disabled="true">
          <span className="tk-root-dot" aria-hidden="true" />
          <span className="tk-root-text">{m.unavailable}</span>
        </span>
      </span>
    );
  }

  const label = rootMode.active
    ? `${m.label}: ${m.on}`
    : `${m.label}: ${m.off}`;

  return (
    <span className={`tk-root-toggle is-${variant}`}>
      <button
        type="button"
        className={`tk-root-btn${rootMode.active ? " is-on" : ""}`}
        onClick={() => void toggle()}
        disabled={busy}
        aria-pressed={rootMode.active}
        title={label}
      >
        <span className="tk-root-dot" aria-hidden="true" />
        <span className="tk-root-text">
          {busy ? m.asking : rootMode.active ? m.on : m.off}
        </span>
      </button>
      {message && variant === "plain" && (
        <span className="tk-root-message">{message}</span>
      )}
    </span>
  );
}
