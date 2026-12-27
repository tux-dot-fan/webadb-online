// ── Mouse look for shooters ─────────────────────────────────────────────────
//
// FPS games on Android rotate the camera from a touch swipe, not from absolute
// pointer position. With pointer lock on the canvas, raw mouse deltas are
// replayed as a finger that drags around a configurable anchor point
// ("mouse:look" mapping). When the drag reaches the edge of the picture the
// finger lifts and restarts at the anchor — a "swipe, re-center" cycle that
// keeps the camera turning indefinitely.
//
// Mouse buttons are handled separately by attachMouseButtons so they work
// with or without pointer lock.

import { AndroidMotionEventAction, type ScrcpyControlMessageWriter } from "@yume-chan/scrcpy";
import type { KeyMapping } from "./keymap";

export const MOUSE_LOOK_CODE = "mouse:look";

export function mouseButtonCode(button: number): string {
  return `mouse:${button}`;
}

export function mouseButtonLabel(button: number): string {
  if (button === 0) return "LMB";
  if (button === 1) return "MMB";
  if (button === 2) return "RMB";
  return `MB${button}`;
}

export interface MouseLookOptions {
  /** Canvas element to lock the pointer on. */
  element: HTMLCanvasElement;
  getMappings: () => KeyMapping[];
  getSize: () => { width: number; height: number };
  isPaused: () => boolean;
  /** Normalised travel per pixel of mouse movement. Default 2.2. */
  sensitivity?: number;
  onLockChange?: (locked: boolean) => void;
  /** Called when a mouse button mapping or the look drag starts / stops. */
  onTouch?: (code: string, mapping: KeyMapping, down: boolean) => void;
  onLog?: (line: string) => void;
}

const EDGE_MIN = 0.06;
const EDGE_MAX = 0.94;
/** Normalised travel per pixel of mouse movement (a swipe feel). */
const DEFAULT_SENSITIVITY = 2.2;

export function attachMouseLook(
  controller: ScrcpyControlMessageWriter,
  options: MouseLookOptions,
): () => void {
  const { element } = options;
  const log = options.onLog ?? (() => {});
  let stopped = false;
  let lookDown = false;
  let lookX = 0;
  let lookY = 0;
  const touch = (
    pointerId: bigint,
    action: AndroidMotionEventAction,
    x: number,
    y: number,
  ) => {
    const size = options.getSize();
    if (!size.width || !size.height) return;
    void controller
      .injectTouch({
        action,
        pointerId,
        pointerX: Math.max(0, Math.round(x * size.width)),
        pointerY: Math.max(0, Math.round(y * size.height)),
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

  const anchor = (): { x: number; y: number } => {
    const mapping = options.getMappings().find((item) => item.code === MOUSE_LOOK_CODE);
    return mapping ? { x: mapping.x, y: mapping.y } : { x: 0.62, y: 0.45 };
  };

  const lookMapping = (): KeyMapping => ({
    id: MOUSE_LOOK_CODE,
    code: MOUSE_LOOK_CODE,
    label: "Look",
    ...anchor(),
  });

  const liftLook = () => {
    if (!lookDown) return;
    lookDown = false;
    touch(BigInt(90), AndroidMotionEventAction.Up, lookX, lookY);
    options.onTouch?.(MOUSE_LOOK_CODE, lookMapping(), false);
  };

  const sizeOf = () => {
    const size = options.getSize();
    return {
      width: size.width || 1,
      height: size.height || 1,
    };
  };

  const onMouseMove = (e: MouseEvent) => {
    if (stopped || options.isPaused()) return;
    if (document.pointerLockElement !== element) return;
    if (!e.movementX && !e.movementY) return;
    // The canvas can be scaled: deltas are in CSS px, the picture is in video
    // px, so divide by the element's rendered width to get a normalised step.
    const rect = element.getBoundingClientRect();
    const rw = rect.width || sizeOf().width;
    const rh = rect.height || sizeOf().height;
    const sensitivity = options.sensitivity ?? DEFAULT_SENSITIVITY;
    const stepX = (e.movementX * sensitivity) / rw;
    const stepY = (e.movementY * sensitivity) / rh;
    const a = anchor();
    if (!lookDown) {
      lookDown = true;
      lookX = a.x;
      lookY = a.y;
      touch(BigInt(90), AndroidMotionEventAction.Down, lookX, lookY);
      options.onTouch?.(MOUSE_LOOK_CODE, lookMapping(), true);
    }
    let nx = lookX + stepX;
    let ny = lookY + stepY;
    const atEdge = nx < EDGE_MIN || nx > EDGE_MAX || ny < EDGE_MIN || ny > EDGE_MAX;
    if (atEdge) {
      // Swipe cycle: lift, restart from the anchor, continue turning.
      liftLook();
      lookDown = true;
      lookX = a.x;
      lookY = a.y;
      touch(BigInt(90), AndroidMotionEventAction.Down, lookX, lookY);
      nx = Math.min(EDGE_MAX, Math.max(EDGE_MIN, lookX + stepX));
      ny = Math.min(EDGE_MAX, Math.max(EDGE_MIN, lookY + stepY));
    }
    lookX = nx;
    lookY = ny;
    touch(BigInt(90), AndroidMotionEventAction.Move, lookX, lookY);
  };

  const onLockChange = () => {
    const locked = document.pointerLockElement === element;
    if (!locked) liftLook();
    options.onLockChange?.(locked);
  };

  const onClick = () => {
    if (stopped || options.isPaused()) return;
    if (document.pointerLockElement === element) return;
    try {
      void element.requestPointerLock();
    } catch {
      /* gesture required or unsupported */
    }
  };

  const onContextMenu = (e: Event) => {
    if (document.pointerLockElement === element) e.preventDefault();
  };

  element.addEventListener("click", onClick);
  element.addEventListener("contextmenu", onContextMenu);
  document.addEventListener("pointerlockchange", onLockChange);
  document.addEventListener("mousemove", onMouseMove);

  return () => {
    stopped = true;
    liftLook();
    element.removeEventListener("click", onClick);
    element.removeEventListener("contextmenu", onContextMenu);
    document.removeEventListener("pointerlockchange", onLockChange);
    document.removeEventListener("mousemove", onMouseMove);
    if (document.pointerLockElement === element) {
      try {
        document.exitPointerLock();
      } catch {
        /* ignore */
      }
    }
    options.onLockChange?.(false);
  };
}


// ── Mouse buttons as first-class touch mappings ──────────────────────────────
// Left / right / middle buttons ("mouse:0", "mouse:2", "mouse:1") behave like
// keyboard keys: holding the button keeps a finger down at the marker, whether
// or not mouse-look (pointer lock) is enabled. Only clicks on the picture
// itself count so UI (dialogs, floating ball) stays clickable.
export interface MouseButtonsOptions {
  element: HTMLCanvasElement;
  getMappings: () => KeyMapping[];
  getSize: () => { width: number; height: number };
  isPaused: () => boolean;
  /** Only accept this button (used while binding a specific button). */
  onlyButton?: () => number | null;
  onTouch?: (code: string, mapping: KeyMapping, down: boolean) => void;
}

export function attachMouseButtons(
  controller: ScrcpyControlMessageWriter,
  options: MouseButtonsOptions,
): () => void {
  const held = new Map<number, bigint>();
  let stopped = false;

  const send = (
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

  const find = (button: number): KeyMapping | null =>
    options
      .getMappings()
      .find((item) => item.code === mouseButtonCode(button)) ?? null;

  const onDown = (e: MouseEvent) => {
    if (stopped || options.isPaused()) return;
    // Only while the pointer is locked (look mode active).
    if (document.pointerLockElement !== options.element) return;
    if (e.target !== options.element) return;
    const only = options.onlyButton?.() ?? null;
    if (only !== null && e.button !== only) return;
    const mapping = find(e.button);
    if (!mapping) return;
    e.preventDefault();
    e.stopPropagation();
    if (held.has(e.button)) return;
    const pointerId = BigInt(200 + e.button);
    held.set(e.button, pointerId);
    send(pointerId, AndroidMotionEventAction.Down, mapping);
    options.onTouch?.(mapping.code, mapping, true);
  };

  const onUp = (e: MouseEvent) => {
    if (stopped) return;
    const pointerId = held.get(e.button);
    if (pointerId === undefined) return;
    held.delete(e.button);
    const mapping = find(e.button);
    if (!mapping) return;
    send(pointerId, AndroidMotionEventAction.Up, mapping);
    options.onTouch?.(mapping.code, mapping, false);
  };

  const releaseAll = () => {
    for (const [button, pointerId] of held) {
      const mapping = find(button);
      held.delete(button);
      if (mapping) {
        send(pointerId, AndroidMotionEventAction.Up, mapping);
        options.onTouch?.(mapping.code, mapping, false);
      }
    }
  };

  // Keep the canvas from also injecting its own touch for the same click.
  const onPointerDown = (e: PointerEvent) => {
    if (stopped || options.isPaused()) return;
    // Only in look mode does the mapped mouse button own the click. Outside
    // look mode the click must reach the canvas and become a normal touch.
    if (document.pointerLockElement !== options.element) return;
    if (e.target !== options.element) return;
    if (!find(e.button)) return;
    e.stopPropagation();
  };

  options.element.addEventListener("pointerdown", onPointerDown, true);
  options.element.addEventListener("mousedown", onDown);
  window.addEventListener("mouseup", onUp);
  window.addEventListener("blur", releaseAll);

  return () => {
    stopped = true;
    releaseAll();
    options.element.removeEventListener("pointerdown", onPointerDown, true);
    options.element.removeEventListener("mousedown", onDown);
    window.removeEventListener("mouseup", onUp);
    window.removeEventListener("blur", releaseAll);
  };
}
