// ── Physical display size override (wm size) ────────────────────────────────
//
// scrcpy's `--max-size` only downscales while preserving the phone's aspect
// ratio, and `--crop` throws pixels away. To mirror the phone's own display at
// a different aspect ratio (16:9, 21:9, 32:9 …) the logical display itself has
// to change, which is what `adb shell wm size WxH` does. Android letterboxes
// the panel and renders apps into the override resolution; scrcpy then captures
// that resolution as-is.
//
// The override is persistent on the device until `wm size reset`, so every
// applied size is remembered and restored when the session stops.

import type { AdbSession } from "@/lib/adb-client";

export interface WmSizePoint {
  width: number;
  height: number;
}

export interface WmSizeState {
  physical: WmSizePoint | null;
  override: WmSizePoint | null;
}

async function runShell(session: AdbSession, args: string[]): Promise<string> {
  const shell = session.adb.subprocess.shellProtocol;
  if (!shell || !shell.isSupported) {
    throw new Error("Device doesn't support Shell V2 protocol");
  }
  const procPromise = shell.spawn(args);
  const result = await procPromise.wait().toString();
  if (result.exitCode !== 0) {
    throw new Error(
      `Command failed (exit ${result.exitCode}): ${args.join(" ")}\n${result.stderr || ""}`,
    );
  }
  return result.stdout || "";
}

function parseSize(line: string | undefined): WmSizePoint | null {
  if (!line) return null;
  const m = /(\d+)x(\d+)/.exec(line);
  if (!m) return null;
  return { width: Number(m[1]), height: Number(m[2]) };
}

/** Read `wm size` to see the physical size and any active override. */
export async function readWmSize(session: AdbSession): Promise<WmSizeState> {
  const out = await runShell(session, ["wm", "size"]);
  return {
    physical: parseSize(/Physical size:.*/.exec(out)?.[0]),
    override: parseSize(/Override size:.*/.exec(out)?.[0]),
  };
}

/**
 * Set a logical display size override.
 *
 * `wm size` takes dimensions in the panel's NATURAL orientation, not the
 * user's chosen landscape frame. Applying a landscape-shaped size (e.g.
 * 2520x1080) to a natural-portrait phone flips the display's natural
 * orientation, which makes the phone render a landscape UI when held upright
 * and a portrait UI when held sideways. So swap the pair when the panel is
 * naturally portrait, keeping the override portrait-shaped and letting
 * rotation produce the landscape frame.
 *
 * Returns the state before the change (for restore) and the size that was
 * actually written.
 */
export async function applyScreenSize(
  session: AdbSession,
  width: number,
  height: number,
): Promise<{ previous: WmSizeState; applied: WmSizePoint }> {
  const previous = await readWmSize(session);
  const physical = previous.physical;
  const naturalPortrait = !!physical && physical.height > physical.width;
  let w = width;
  let h = height;
  if (naturalPortrait && w > h) {
    [w, h] = [h, w];
  }
  await runShell(session, ["wm", "size", `${w}x${h}`]);
  return { previous, applied: { width: w, height: h } };
}

/** Clear any size override and go back to the panel's physical resolution. */
export async function resetScreenSize(session: AdbSession): Promise<void> {
  await runShell(session, ["wm", "size", "reset"]);
}

/** Undo a size override: restore the previous override, or reset entirely. */
export async function restoreScreenSize(
  session: AdbSession,
  previous: WmSizeState,
): Promise<void> {
  if (previous.override) {
    await runShell(session, [
      "wm",
      "size",
      `${previous.override.width}x${previous.override.height}`,
    ]);
  } else {
    await runShell(session, ["wm", "size", "reset"]);
  }
}

// ── Crash recovery ──────────────────────────────────────────────────────────
//
// The override survives a page reload (or a crashed tab) because it lives on
// the device, not in the browser. Remember the previous state in localStorage
// so a later visit can offer a one-click restore.

const STORE_KEY = "webadb.online:wm-size-restore";

export interface StoredOverride {
  prev: WmSizeState;
  applied: WmSizePoint;
}

export function loadStoredOverride(): StoredOverride | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredOverride;
    if (!parsed?.prev) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredOverride(value: StoredOverride): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(value));
  } catch {
    /* storage full / disabled */
  }
}

export function clearStoredOverride(): void {
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {
    /* ignore */
  }
}
