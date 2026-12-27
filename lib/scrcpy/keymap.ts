// ── Keyboard → touch mapping ────────────────────────────────────────────────
//
// Many phone games only understand touches, not keyboard events. A mapping
// binds a keyboard key (KeyboardEvent.code, so layout independent) to a point
// on the game picture: pressing the key holds a finger down there, releasing
// lifts it. Several keys can be held at once — each mapping owns its own
// scrcpy pointerId, which Android sees as a separate finger.
//
// Mappings are stored in localStorage, so a game's layout survives reloads.

import {
  AndroidMotionEventAction,
  type ScrcpyControlMessageWriter,
} from "@yume-chan/scrcpy";

export interface KeyMapping {
  id: string;
  /**
   * KeyboardEvent.code ("KeyW", "Space", "ArrowUp") for keyboard keys;
   * "pad:<buttonIndex>" for a gamepad button; "stick:up|down|left|right" for
   * directions of the gamepad's left stick.
   */
  code: string;
  /** Short label drawn on the marker. */
  label: string;
  /** Normalised position inside the video frame (0..1). */
  x: number;
  y: number;
  /**
   * Combo mapping: all of these KeyboardEvent.codes must be held together.
   * `code` is then the same codes joined with "+" (used as the identity).
   */
  codes?: string[];
}

const STORE_KEY = "webadb.online:keymap";

/** Marker that turns WASD (and diagonals) into joystick drags from this point. */
export const STICK_CENTER_CODE = "joystick:center";

/** Movement mappings that drag from the stick center when one is placed. */
export function isJoystickMovement(mapping: KeyMapping): boolean {
  if (mapping.codes && mapping.codes.length > 1) {
    const moveKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);
    return mapping.codes.every((code) => moveKeys.has(code));
  }
  return ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
    mapping.code,
  );
}

export function loadKeyMappings(): KeyMapping[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is KeyMapping =>
          item &&
          typeof item.id === "string" &&
          typeof item.code === "string" &&
          typeof item.label === "string" &&
          typeof item.x === "number" &&
          typeof item.y === "number",
      )
      .map((item) => ({
        ...item,
        x: Math.min(1, Math.max(0, item.x)),
        y: Math.min(1, Math.max(0, item.y)),
      }));
  } catch {
    return [];
  }
}

export function saveKeyMappings(mappings: KeyMapping[]): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(mappings));
  } catch {
    /* storage full / disabled */
  }
}

/** Human-readable label for a KeyboardEvent.code. */
export function keyLabel(code: string): string {
  if (!code) return "?";
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return `Num${code.slice(6)}`;
  switch (code) {
    case "Space":
      return "Space";
    case "ArrowUp":
      return "↑";
    case "ArrowDown":
      return "↓";
    case "ArrowLeft":
      return "←";
    case "ArrowRight":
      return "→";
    case "ShiftLeft":
      return "LShift";
    case "ShiftRight":
      return "RShift";
    case "ControlLeft":
      return "LCtrl";
    case "ControlRight":
      return "RCtrl";
    case "AltLeft":
      return "LAlt";
    case "AltRight":
      return "RAlt";
    case "Enter":
      return "Enter";
    case "Tab":
      return "Tab";
    case "CapsLock":
      return "Caps";
    case "Backspace":
      return "Bksp";
    default:
      return code.length > 6 ? code.slice(0, 6) : code;
  }
}

export interface KeymapKit {
  id: string;
  name: string;
  mappings: KeyMapping[];
}

const KITS_KEY = "webadb.online:keymap-kits";

/** User-saved kits ("my kits"), each a named copy of the key mapping. */
export function loadKeymapKits(): KeymapKit[] {
  try {
    const raw = localStorage.getItem(KITS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is KeymapKit =>
        item &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        Array.isArray(item.mappings),
    );
  } catch {
    return [];
  }
}

export function saveKeymapKits(kits: KeymapKit[]): void {
  try {
    localStorage.setItem(KITS_KEY, JSON.stringify(kits));
  } catch {
    /* storage full / disabled */
  }
}

/** Fresh copies of a kit's mappings with new ids. */
export function mappingsFromKit(kit: KeymapKit): KeyMapping[] {
  return kit.mappings.map((item, index) => ({
    ...item,
    id: `k${Date.now().toString(36)}${index.toString(36)}`,
  }));
}

const PAD_LABELS: Record<number, string> = {
  0: "A",
  1: "B",
  2: "X",
  3: "Y",
  4: "LB",
  5: "RB",
  6: "LT",
  7: "RT",
  8: "Back",
  9: "Start",
  10: "L3",
  11: "R3",
  12: "↑",
  13: "↓",
  14: "←",
  15: "→",
  16: "Home",
  17: "R3",
};

export function gamepadButtonLabel(index: number): string {
  return PAD_LABELS[index] ?? `Btn${index}`;
}

export function isGamepadCode(code: string): boolean {
  return code.startsWith("pad:") || code.startsWith("stick:");
}

export interface KeymapForwardingOptions {
  /** Latest mappings (read on every key event). */
  getMappings: () => KeyMapping[];
  /** Current video size in device pixels. */
  getSize: () => { width: number; height: number };
  /** True while the user is placing/editing markers; keys are not injected. */
  isPaused: () => boolean;
  /** Separate gate for gamepad mappings; defaults to isPaused(). */
  isPadPaused?: () => boolean;
  /** Enter presses while mapping is enabled (toggles mouse look / normal mouse). */
  onToggleLook?: () => void;
  /** Gamepad index to read for pad:/stick: mappings. */
  getPadIndex?: () => number | null;
  /** Called when a mapping's finger goes down / up (for on-screen feedback). */
  onTouch?: (code: string, mapping: KeyMapping, down: boolean) => void;
  onLog?: (line: string) => void;
}

/**
 * Attach window-level listeners that turn mapped keys into hold/release
 * touches. Returns a cleanup that lifts every finger still down.
 */

// Typing into a text field (e.g. naming a key-mapping kit) must not be
// swallowed by key injection or bound as a game key.
function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select";
}

export function attachKeymapForwarding(
  controller: ScrcpyControlMessageWriter,
  options: KeymapForwardingOptions,
): () => void {
  const held = new Map<string, bigint>();
  const log = options.onLog ?? (() => {});
  let stopped = false;

  const touch = (
    pointerId: bigint,
    action: AndroidMotionEventAction,
    mapping: KeyMapping,
  ) => {
    const size = options.getSize();
    if (!size.width || !size.height) return;
    void controller
      .injectTouch({
        action,
        pointerId,
        pointerX: Math.max(0, Math.round(mapping.x * size.width)),
        pointerY: Math.max(0, Math.round(mapping.y * size.height)),
        videoWidth: size.width,
        videoHeight: size.height,
        pressure: 1,
        actionButton: 0,
        buttons: 0,
      })
      .catch(() => {
        /* control stream closed */
      });
  };

  const pointerIdFor = (mapping: KeyMapping, index: number): bigint =>
    BigInt(100 + index);

  const findMapping = (code: string): { mapping: KeyMapping; index: number } | null => {
    const mappings = options.getMappings();
    const index = mappings.findIndex((item) => item.code === code);
    if (index < 0) return null;
    return { mapping: mappings[index], index };
  };

  // Keyboard + combo mappings. A combo (e.g. W+D) owns its keys: while the
  // combo is satisfied, the single-key mapping for those keys is lifted and
  // only the combo touch fires (never W + D + W+D together).
  const keysDown = new Set<string>();
  const activeSingles = new Map<string, bigint>();
  const activeCombos = new Map<string, bigint>();

  const isCombo = (mapping: KeyMapping): boolean =>
    !!mapping.codes && mapping.codes.length > 1;

  const findSingleIndex = (code: string): number =>
    options
      .getMappings()
      .findIndex((item) => item.code === code && !isCombo(item));

  const keyIsMapped = (code: string): boolean => {
    const mappings = options.getMappings();
    return mappings.some(
      (item) =>
        (!isCombo(item) && item.code === code) ||
        (isCombo(item) && item.codes?.includes(code)),
    );
  };

  const reconcile = () => {
    const mappings = options.getMappings();
    const combos: { mapping: KeyMapping; index: number }[] = [];
    mappings.forEach((mapping, index) => {
      if (isCombo(mapping)) combos.push({ mapping, index });
    });
    // Prefer the longest satisfied combo when combos overlap.
    const satisfied = combos
      .filter(({ mapping }) =>
        mapping.codes!.every((code) => keysDown.has(code)),
      )
      .sort((a, b) => b.mapping.codes!.length - a.mapping.codes!.length);
    const claimed = new Set<string>();
    satisfied.forEach(({ mapping }) =>
      mapping.codes!.forEach((code) => claimed.add(code)),
    );

    for (const [id, pointerId] of [...activeCombos]) {
      if (satisfied.some((entry) => entry.mapping.id === id)) continue;
      const entry = combos.find((item) => item.mapping.id === id);
      activeCombos.delete(id);
      if (entry) {
        touch(pointerId, AndroidMotionEventAction.Up, entry.mapping);
        options.onTouch?.(entry.mapping.code, entry.mapping, false);
        log(`keymap: ${entry.mapping.label} up`);
      }
    }

    for (const [code, pointerId] of [...activeSingles]) {
      if (keysDown.has(code) && !claimed.has(code)) continue;
      const index = findSingleIndex(code);
      activeSingles.delete(code);
      if (index >= 0) {
        touch(pointerId, AndroidMotionEventAction.Up, mappings[index]);
        options.onTouch?.(mappings[index].code, mappings[index], false);
      }
    }

    const center = mappings.find((item) => item.code === STICK_CENTER_CODE) ?? null;

    for (const { mapping, index } of satisfied) {
      if (mapping.codes!.some((code) => !keysDown.has(code))) continue;
      if (activeCombos.has(mapping.id)) continue;
      const pointerId = pointerIdFor(mapping, index);
      activeCombos.set(mapping.id, pointerId);
      if (center && isJoystickMovement(mapping)) {
        // Joystick mode: finger goes down at the center, then drags to the
        // direction point and stays there until release.
        touch(pointerId, AndroidMotionEventAction.Down, center);
        touch(pointerId, AndroidMotionEventAction.Move, mapping);
      } else {
        touch(pointerId, AndroidMotionEventAction.Down, mapping);
      }
      options.onTouch?.(mapping.code, mapping, true);
      log(`keymap: ${mapping.label} down`);
    }

    for (const code of keysDown) {
      if (claimed.has(code) || activeSingles.has(code)) continue;
      const index = findSingleIndex(code);
      if (index < 0) continue;
      const pointerId = pointerIdFor(mappings[index], index);
      activeSingles.set(code, pointerId);
      if (center && isJoystickMovement(mappings[index])) {
        touch(pointerId, AndroidMotionEventAction.Down, center);
        touch(pointerId, AndroidMotionEventAction.Move, mappings[index]);
      } else {
        touch(pointerId, AndroidMotionEventAction.Down, mappings[index]);
      }
      options.onTouch?.(mappings[index].code, mappings[index], true);
      log(`keymap: ${mappings[index].label} down`);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (stopped) return;
    if (isEditableTarget(e.target)) return;
    if (e.code === "Enter" && options.onToggleLook) {
      if (e.repeat) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      options.onToggleLook();
      return;
    }
    if (options.isPaused()) return;
    if (e.code === "Escape") return;
    if (!keyIsMapped(e.code)) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (e.repeat || keysDown.has(e.code)) return;
    keysDown.add(e.code);
    reconcile();
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (stopped) return;
    if (!keysDown.has(e.code)) return;
    keysDown.delete(e.code);
    const wasActive =
      activeSingles.has(e.code) ||
      [...activeCombos.keys()].some((id) =>
        options
          .getMappings()
          .some(
            (item) =>
              item.id === id && item.codes?.includes(e.code),
          ),
      );
    if (!wasActive && !keyIsMapped(e.code)) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    reconcile();
  };

  const releaseAll = () => {
    const mappings = options.getMappings();
    for (const [id, pointerId] of activeCombos) {
      const mapping = mappings.find((item) => item.id === id);
      activeCombos.delete(id);
      if (mapping) {
        touch(pointerId, AndroidMotionEventAction.Up, mapping);
        options.onTouch?.(mapping.code, mapping, false);
      }
    }
    for (const [code, pointerId] of activeSingles) {
      const index = findSingleIndex(code);
      activeSingles.delete(code);
      if (index >= 0) {
        touch(pointerId, AndroidMotionEventAction.Up, mappings[index]);
        options.onTouch?.(mappings[index].code, mappings[index], false);
      }
    }
    keysDown.clear();
  };

  // ── Gamepad buttons and left stick ───────────────────────────────────────
  const padHeld = new Map<string, bigint>();
  const STICK_ON = 0.55;
  const STICK_OFF = 0.35;
  const stickState = { up: false, down: false, left: false, right: false };

  const readPad = (): Gamepad | null => {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    const wanted = options.getPadIndex?.();
    // A stale index can point at a disconnected (e.g. Bluetooth-dropped)
    // slot; only use slots that are still connected.
    if (wanted != null && pads[wanted]?.connected) return pads[wanted];
    for (const pad of pads) {
      if (pad && pad.connected) return pad;
    }
    return null;
  };

  const setPadTouch = (
    code: string,
    down: boolean,
    mapping: KeyMapping,
    index: number,
  ) => {
    const pointerId = pointerIdFor(mapping, index);
    if (down && !padHeld.has(code)) {
      padHeld.set(code, pointerId);
      touch(pointerId, AndroidMotionEventAction.Down, mapping);
      options.onTouch?.(mapping.code, mapping, true);
    } else if (!down && padHeld.has(code)) {
      padHeld.delete(code);
      touch(pointerId, AndroidMotionEventAction.Up, mapping);
      options.onTouch?.(mapping.code, mapping, false);
    }
  };

  let lastPadFrame = 0;
  const pollPad = (now: number) => {
    if (stopped) return;
    if (now - lastPadFrame >= 16) {
      lastPadFrame = now;
      const mappings = options.getMappings();
      const hasPad = mappings.some((item) => isGamepadCode(item.code));
      if (hasPad) {
        const paused = options.isPadPaused
          ? options.isPadPaused()
          : options.isPaused();
        const pad = readPad();
        mappings.forEach((mapping, index) => {
          if (mapping.code.startsWith("pad:")) {
            const buttonIndex = Number(mapping.code.slice(4));
            const button = pad?.buttons[buttonIndex];
            const down =
              !paused &&
              !!button &&
              (button.pressed || button.value > 0.5);
            setPadTouch(mapping.code, down, mapping, index);
          } else if (mapping.code.startsWith("stick:")) {
            const dir = mapping.code.slice(6);
            const x = pad?.axes[0] ?? 0;
            const y = pad?.axes[1] ?? 0;
            const current = stickState[dir as keyof typeof stickState];
            const threshold = current ? STICK_OFF : STICK_ON;
            let down = false;
            if (dir === "up") down = !!pad && y < -threshold;
            else if (dir === "down") down = !!pad && y > threshold;
            else if (dir === "left") down = !!pad && x < -threshold;
            else if (dir === "right") down = !!pad && x > threshold;
            if (paused) down = false;
            if (dir in stickState) {
              stickState[dir as keyof typeof stickState] = down;
            }
            setPadTouch(mapping.code, down, mapping, index);
          }
        });
      }
    }
    requestAnimationFrame(pollPad);
  };
  const padFrame = requestAnimationFrame(pollPad);

  const releasePadAll = () => {
    const mappings = options.getMappings();
    for (const [code, pointerId] of padHeld) {
      const index = mappings.findIndex((item) => item.code === code);
      const mapping = index >= 0 ? mappings[index] : null;
      padHeld.delete(code);
      if (mapping) {
        touch(pointerId, AndroidMotionEventAction.Up, mapping);
        options.onTouch?.(mapping.code, mapping, false);
      }
    }
    stickState.up = stickState.down = stickState.left = stickState.right = false;
  };

  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("blur", releaseAll);
  window.addEventListener("blur", releasePadAll);

  return () => {
    stopped = true;
    cancelAnimationFrame(padFrame);
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("blur", releaseAll);
    window.removeEventListener("blur", releasePadAll);
    releaseAll();
    releasePadAll();
  };
}
