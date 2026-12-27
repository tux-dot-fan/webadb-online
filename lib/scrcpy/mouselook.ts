// ── Mouse look for shooters ─────────────────────────────────────────────────
//
// FPS games on Android rotate the camera from a touch swipe, not from absolute
// pointer position. With pointer lock on the canvas, raw mouse deltas are
// replayed as a finger that drags around a configurable anchor point
// ("mouse:look" mapping). When the drag reaches the edge of the picture the
// finger lifts and restarts at the anchor — a "swipe, re-center" cycle that
// keeps the camera turning indefinitely.
//
// Left / right mouse buttons are first-class mappings ("mouse:0", "mouse:2"):
// while the button is held, a finger stays down at that mapping's marker.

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
  const buttonHeld = new Map<number, bigint>();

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

  const onMouseDown = (e: MouseEvent) => {
    if (stopped || options.isPaused()) return;
    if (document.pointerLockElement !== element) return;
    e.preventDefault();
    const mapping = options
      .getMappings()
      .find((item) => item.code === mouseButtonCode(e.button));
    if (!mapping) return;
    const pointerId = BigInt(91 + e.button);
    if (buttonHeld.has(e.button)) return;
    buttonHeld.set(e.button, pointerId);
    touch(pointerId, AndroidMotionEventAction.Down, mapping.x, mapping.y);
    options.onTouch?.(mapping.code, mapping, true);
    log(`mouselook: button ${e.button} down`);
  };

  const onMouseUp = (e: MouseEvent) => {
    if (stopped) return;
    const pointerId = buttonHeld.get(e.button);
    if (pointerId === undefined) return;
    const mapping = options
      .getMappings()
      .find((item) => item.code === mouseButtonCode(e.button));
    buttonHeld.delete(e.button);
    if (!mapping) return;
    touch(pointerId, AndroidMotionEventAction.Up, mapping.x, mapping.y);
    options.onTouch?.(mapping.code, mapping, false);
  };

  const releaseButtons = () => {
    for (const [button, pointerId] of buttonHeld) {
      const mapping = options
        .getMappings()
        .find((item) => item.code === mouseButtonCode(button));
      buttonHeld.delete(button);
      if (mapping) {
        touch(pointerId, AndroidMotionEventAction.Up, mapping.x, mapping.y);
        options.onTouch?.(mapping.code, mapping, false);
      }
    }
  };

  const onLockChange = () => {
    const locked = document.pointerLockElement === element;
    if (!locked) {
      liftLook();
      releaseButtons();
    }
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
  document.addEventListener("mousedown", onMouseDown);
  document.addEventListener("mouseup", onMouseUp);

  return () => {
    stopped = true;
    liftLook();
    releaseButtons();
    element.removeEventListener("click", onClick);
    element.removeEventListener("contextmenu", onContextMenu);
    document.removeEventListener("pointerlockchange", onLockChange);
    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mousedown", onMouseDown);
    document.removeEventListener("mouseup", onMouseUp);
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
