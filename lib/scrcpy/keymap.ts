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
  /** KeyboardEvent.code, e.g. "KeyW", "Space", "ArrowUp". */
  code: string;
  /** Short label drawn on the marker. */
  label: string;
  /** Normalised position inside the video frame (0..1). */
  x: number;
  y: number;
}

const STORE_KEY = "webadb.online:keymap";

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

export interface KeymapForwardingOptions {
  /** Latest mappings (read on every key event). */
  getMappings: () => KeyMapping[];
  /** Current video size in device pixels. */
  getSize: () => { width: number; height: number };
  /** True while the user is placing/editing markers; keys are not injected. */
  isPaused: () => boolean;
  onLog?: (line: string) => void;
}

/**
 * Attach window-level listeners that turn mapped keys into hold/release
 * touches. Returns a cleanup that lifts every finger still down.
 */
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

  const onKeyDown = (e: KeyboardEvent) => {
    if (stopped || options.isPaused()) return;
    if (e.key === "Escape" || e.code === "Escape") return;
    const found = findMapping(e.code);
    if (!found) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (held.has(e.code)) return;
    const pointerId = pointerIdFor(found.mapping, found.index);
    held.set(e.code, pointerId);
    touch(pointerId, AndroidMotionEventAction.Down, found.mapping);
    log(`keymap: ${found.mapping.label} down`);
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (stopped) return;
    const pointerId = held.get(e.code);
    if (pointerId === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    held.delete(e.code);
    const found = findMapping(e.code);
    if (!found) return;
    touch(pointerId, AndroidMotionEventAction.Up, found.mapping);
  };

  const releaseAll = () => {
    for (const [code, pointerId] of held) {
      const found = findMapping(code);
      held.delete(code);
      if (found) touch(pointerId, AndroidMotionEventAction.Up, found.mapping);
    }
  };

  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("blur", releaseAll);

  return () => {
    stopped = true;
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("blur", releaseAll);
    releaseAll();
  };
}
