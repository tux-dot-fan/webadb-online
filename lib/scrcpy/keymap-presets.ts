// ── Key mapping starter kits ────────────────────────────────────────────────
//
// Community-typical touch positions for popular landscape games, expressed in
// normalised video coordinates (0..1, origin top-left of the game picture).
// They are a starting point: once applied the user drags markers to match the
// exact UI of their device and game version.

import type { KeyMapping } from "./keymap";
import { keyLabel } from "./keymap";

type PresetPoint = [code: string, x: number, y: number];

export interface KeymapPreset {
  id: string;
  /** Message key for the human name. */
  nameKey:
    | "keyMapPresetMoba"
    | "keyMapPresetFps"
    | "keyMapPresetFps3"
    | "keyMapPresetFps4"
    | "keyMapPresetTft"
    | "keyMapPresetAction"
    | "keyMapPresetHonkai";
  points: PresetPoint[];
}

/** 4 separate touch points forming a D-pad around (cx, cy). */
function dpad(cx: number, cy: number, r: number): PresetPoint[] {
  return [
    ["KeyW", cx, cy - r],
    ["KeyS", cx, cy + r],
    ["KeyA", cx - r * 0.9, cy],
    ["KeyD", cx + r * 0.9, cy],
  ];
}

export const KEYMAP_PRESETS: KeymapPreset[] = [
  {
    // Honor of Kings / 王者荣耀 and similar MOBA layouts: left stick,
    // attack + three skills in the lower right, heal/recall above them.
    id: "moba",
    nameKey: "keyMapPresetMoba",
    points: [
      ...dpad(0.15, 0.68, 0.09),
      ["KeyJ", 0.86, 0.78], // attack
      ["KeyK", 0.93, 0.65], // skill 1
      ["KeyL", 0.82, 0.65], // skill 2
      ["KeyU", 0.73, 0.8], // skill 3
      ["KeyI", 0.88, 0.34], // heal
      ["KeyO", 0.94, 0.2], // recall
      ["KeyB", 0.07, 0.16], // shop
    ],
  },
  {
    // PUBG Mobile / 和平精英 and similar shooters: left stick, fire and
    // stance buttons on the right, reload/pickup/inventory around them.
    id: "fps",
    nameKey: "keyMapPresetFps",
    points: [
      ...dpad(0.14, 0.72, 0.09),
      ["KeyJ", 0.86, 0.68], // fire
      ["KeyK", 0.9, 0.84], // crouch
      ["KeyL", 0.79, 0.86], // prone
      ["Space", 0.92, 0.48], // jump
      ["KeyR", 0.7, 0.6], // reload
      ["KeyF", 0.62, 0.5], // pick up / interact
      ["KeyB", 0.95, 0.3], // backpack
      ["ShiftLeft", 0.06, 0.54], // sprint
    ],
  },
  {
    // Shooter, 3 fingers: left thumb moves, right thumb aims, left index
    // fires from a button high on the left.
    id: "fps3",
    nameKey: "keyMapPresetFps3",
    points: [
      ...dpad(0.14, 0.74, 0.09),
      ["KeyJ", 0.17, 0.2], // fire (left index)
      ["KeyK", 0.91, 0.84], // crouch
      ["KeyL", 0.8, 0.86], // prone
      ["Space", 0.93, 0.46], // jump
      ["KeyR", 0.84, 0.6], // reload
      ["KeyF", 0.66, 0.52], // pick up
      ["KeyB", 0.96, 0.28], // backpack
    ],
  },
  {
    // Shooter, 4 fingers: both indexes on fire/scope buttons high on the
    // screen, both thumbs on movement and aim.
    id: "fps4",
    nameKey: "keyMapPresetFps4",
    points: [
      ...dpad(0.12, 0.78, 0.08),
      ["KeyJ", 0.14, 0.18], // fire (left index)
      ["KeyK", 0.86, 0.18], // scope (right index)
      ["KeyL", 0.91, 0.86], // crouch
      ["KeyU", 0.79, 0.86], // prone
      ["Space", 0.93, 0.58], // jump
      ["KeyR", 0.74, 0.62], // reload
      ["KeyF", 0.6, 0.52], // pick up
      ["KeyO", 0.95, 0.34], // backpack
      ["ShiftLeft", 0.05, 0.52], // sprint
    ],
  },
  {
    // Auto-chess / TFT (金铲铲之战): the shop row is tapped constantly, so
    // number keys buy the five slots and D refreshes.
    id: "tft",
    nameKey: "keyMapPresetTft",
    points: [
      ["Digit1", 0.3, 0.9], // shop slot 1
      ["Digit2", 0.4, 0.9], // shop slot 2
      ["Digit3", 0.5, 0.9], // shop slot 3
      ["Digit4", 0.6, 0.9], // shop slot 4
      ["Digit5", 0.7, 0.9], // shop slot 5
      ["KeyD", 0.87, 0.9], // refresh
      ["KeyF", 0.14, 0.88], // buy XP
      ["Space", 0.5, 0.42], // centre board
    ],
  },
  {
    // Action / open-world RPGs (Genshin-like): left stick, jump, attack,
    // skill and burst on the right, interact nearby.
    id: "action",
    nameKey: "keyMapPresetAction",
    points: [
      ...dpad(0.14, 0.72, 0.09),
      ["Space", 0.87, 0.76], // jump
      ["KeyJ", 0.91, 0.63], // attack
      ["KeyK", 0.8, 0.66], // elemental skill
      ["KeyL", 0.79, 0.82], // burst
      ["KeyE", 0.66, 0.5], // interact
    ],
  },
  {
    // Action games with a dedicated dodge (Honkai Impact-like): jump,
    // attack, skill, ultimate and dodge clustered on the right.
    id: "honkai",
    nameKey: "keyMapPresetHonkai",
    points: [
      ...dpad(0.14, 0.74, 0.09),
      ["Space", 0.86, 0.78], // jump
      ["KeyJ", 0.92, 0.66], // attack
      ["KeyK", 0.82, 0.64], // skill
      ["KeyL", 0.79, 0.82], // dodge
      ["KeyU", 0.72, 0.74], // ultimate
      ["KeyE", 0.64, 0.52], // interact
    ],
  },
];

let seq = 0;

function presetLabel(code: string): string {
  if (code === "mouse:0") return "LMB";
  if (code === "mouse:1") return "MMB";
  if (code === "mouse:2") return "RMB";
  return keyLabel(code);
}

/** Default mouse-button markers every preset/kit starts with (draggable). */
export const DEFAULT_MOUSE_POINTS: PresetPoint[] = [
  ["mouse:0", 0.86, 0.74], // left: fire / attack
  ["mouse:2", 0.77, 0.56], // right: aim
  ["mouse:1", 0.93, 0.88], // middle
];

/** Left-hand keys every preset/kit gets when not already present. */
const DEFAULT_LEFT_HAND_POINTS: PresetPoint[] = [
  // number row
  ["Digit1", 0.04, 0.06],
  ["Digit2", 0.1, 0.06],
  ["Digit3", 0.16, 0.06],
  ["Digit4", 0.22, 0.06],
  ["Digit5", 0.28, 0.06],
  ["Digit6", 0.34, 0.06],
  // QWERTY
  ["KeyQ", 0.04, 0.14],
  ["KeyW", 0.105, 0.14],
  ["KeyE", 0.17, 0.14],
  ["KeyR", 0.235, 0.14],
  ["KeyT", 0.3, 0.14],
  ["KeyY", 0.365, 0.14],
  // ASDFGH
  ["KeyA", 0.05, 0.22],
  ["KeyS", 0.115, 0.22],
  ["KeyD", 0.18, 0.22],
  ["KeyF", 0.245, 0.22],
  ["KeyG", 0.31, 0.22],
  ["KeyH", 0.375, 0.22],
  // ZXCVB
  ["KeyZ", 0.05, 0.3],
  ["KeyX", 0.115, 0.3],
  ["KeyC", 0.18, 0.3],
  ["KeyV", 0.245, 0.3],
  ["KeyB", 0.31, 0.3],
  // modifiers
  ["Tab", 0.04, 0.38],
  ["CapsLock", 0.11, 0.38],
  ["ShiftLeft", 0.19, 0.38],
  ["ControlLeft", 0.27, 0.38],
  ["AltLeft", 0.35, 0.38],
  // space
  ["Space", 0.19, 0.46],
  // arrow keys
  ["ArrowUp", 0.36, 0.56],
  ["ArrowLeft", 0.3, 0.64],
  ["ArrowDown", 0.36, 0.72],
  ["ArrowRight", 0.42, 0.64],
];

/** WASD diagonal combos: midpoint of the two single-key markers. */
const DEFAULT_COMBOS: { keys: string[]; label: string }[] = [
  { keys: ["KeyW", "KeyA"], label: "W+A" },
  { keys: ["KeyW", "KeyD"], label: "W+D" },
  { keys: ["KeyS", "KeyA"], label: "S+A" },
  { keys: ["KeyS", "KeyD"], label: "S+D" },
];

/**
 * Fill a mapping list with the defaults every preset/kit should carry:
 * mouse buttons, WASD diagonals and common left-hand keys (only what is
 * missing, so user positions are never overwritten).
 */
export function withDefaultMouseButtons(
  mappings: KeyMapping[],
  makeId: (index: number) => string,
): KeyMapping[] {
  let next = mappings.map((item) => item);
  let counter = next.length;
  const add = (code: string, label: string, x: number, y: number, codes?: string[]) => {
    if (next.some((item) => item.code === code)) return;
    next = [
      ...next,
      {
        id: makeId(counter++),
        code,
        label,
        x,
        y,
        ...(codes ? { codes } : {}),
      },
    ];
  };
  for (const [code, x, y] of DEFAULT_MOUSE_POINTS) {
    add(code, presetLabel(code), x, y);
  }
  for (const [code, x, y] of DEFAULT_LEFT_HAND_POINTS) {
    if (code === "Space" && next.some((item) => item.code === "Space")) continue;
    add(code, presetLabel(code), x, y);
  }
  for (const { keys, label } of DEFAULT_COMBOS) {
    const points = keys.map((key) =>
      next.find((item) => item.code === key && !item.codes),
    );
    if (points.some((point) => !point)) continue;
    const [a, b] = points as KeyMapping[];
    add(
      keys.join("+"),
      label,
      Number(((a.x + b.x) / 2).toFixed(3)),
      Number(((a.y + b.y) / 2).toFixed(3)),
      keys,
    );
  }
  return next;
}

/** Expand a preset into fresh mapping records (unique ids, no duplicates). */
export function buildPresetMappings(presetId: string): KeyMapping[] {
  const preset = KEYMAP_PRESETS.find((item) => item.id === presetId);
  if (!preset) return [];
  const makeId = () => `p${Date.now().toString(36)}${(seq++).toString(36)}`;
  const base = preset.points.map(([code, x, y]) => ({
    id: makeId(),
    code,
    label: presetLabel(code),
    x,
    y,
  }));
  return withDefaultMouseButtons(base, () => makeId());
}
