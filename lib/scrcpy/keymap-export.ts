// ── Key mapping config export / import ──────────────────────────────────────
//
// A config is a portable JSON file holding every touch mapping (keys, combos,
// mouse buttons, gamepad buttons/stick), the mouse-look sensitivity and the
// game resolution it was tuned for. Positions are normalised (0..1), so a
// config still works on another device; the resolution is recorded so the
// importer can tell the user what it was designed for.

import type { KeyMapping } from "./keymap";

export const KEYMAP_EXPORT_FORMAT = "webadb-game-mirror-keymap";
export const KEYMAP_EXPORT_VERSION = 1;

export interface KeymapExport {
  format: typeof KEYMAP_EXPORT_FORMAT;
  version: number;
  /** "1280x720" (video / game resolution when exported), or null if unknown. */
  resolution: string | null;
  mouseSensitivity?: number;
  mappings: KeyMapping[];
}

export function buildKeymapExport(
  mappings: KeyMapping[],
  options: { resolution?: string | null; sensitivity?: number } = {},
): KeymapExport {
  return {
    format: KEYMAP_EXPORT_FORMAT,
    version: KEYMAP_EXPORT_VERSION,
    resolution: options.resolution ?? null,
    mouseSensitivity: options.sensitivity,
    mappings: mappings.map((item) => ({
      id: item.id,
      code: item.code,
      label: item.label,
      x: Math.min(1, Math.max(0, item.x)),
      y: Math.min(1, Math.max(0, item.y)),
      ...(item.codes ? { codes: [...item.codes] } : {}),
    })),
  };
}

export interface ParsedKeymap {
  mappings: KeyMapping[];
  resolution: string | null;
  mouseSensitivity: number | null;
}

/** Parse and validate an exported config. Throws a descriptive Error. */
export function parseKeymapExport(text: string): ParsedKeymap {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("not-json");
  }
  if (!data || typeof data !== "object") throw new Error("bad-format");
  const obj = data as Record<string, unknown>;
  if (obj.format !== KEYMAP_EXPORT_FORMAT) throw new Error("bad-format");
  if (!Array.isArray(obj.mappings)) throw new Error("bad-format");
  const mappings: KeyMapping[] = [];
  for (const raw of obj.mappings) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (
      typeof item.id !== "string" ||
      typeof item.code !== "string" ||
      typeof item.label !== "string" ||
      typeof item.x !== "number" ||
      typeof item.y !== "number"
    ) {
      continue;
    }
    const codes = Array.isArray(item.codes)
      ? item.codes.filter((code): code is string => typeof code === "string")
      : undefined;
    mappings.push({
      id: item.id,
      code: item.code,
      label: item.label,
      x: Math.min(1, Math.max(0, item.x)),
      y: Math.min(1, Math.max(0, item.y)),
      ...(codes && codes.length > 1 ? { codes } : {}),
    });
  }
  if (mappings.length === 0) throw new Error("empty");
  const resolution =
    typeof obj.resolution === "string" ? obj.resolution : null;
  const sensitivity =
    typeof obj.mouseSensitivity === "number" &&
    Number.isFinite(obj.mouseSensitivity)
      ? obj.mouseSensitivity
      : null;
  return { mappings, resolution, mouseSensitivity: sensitivity };
}
