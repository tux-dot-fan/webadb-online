// ── Scrcpy input bridge ──────────────────────────────────────────────────────
//
// Translates browser pointer / wheel events into scrcpy control messages.
// Coordinates are normalised against the canvas rect and scaled to the current
// video dimensions — those are the same dimensions scrcpy uses for touch
// injection, so rotation / --max-size / crop don't need a second transform.
//
// Multi-touch follows Android's MotionEvent action protocol: the first finger
// is Down, additional fingers are PointerDown, lifting one of several is
// PointerUp, and lifting the last is Up.

import {
  AndroidKeyCode,
  AndroidKeyEventAction,
  AndroidMotionEventAction,
  type AndroidMotionEventAction as AndroidMotionAction,
  type ScrcpyControlMessageWriter,
} from "@yume-chan/scrcpy";

export interface ScrcpyPointerLike {
  pointerId: number;
  pointerType: string;
  pressure: number;
  buttons: number;
  button: number;
  clientX: number;
  clientY: number;
}

export interface ScrcpyWheelLike {
  clientX: number;
  clientY: number;
  deltaX: number;
  deltaY: number;
}

export interface ScrcpySize {
  width: number;
  height: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class ScrcpyCanvasInput {
  readonly #controller: ScrcpyControlMessageWriter;
  readonly #canvas: HTMLCanvasElement;
  readonly #getSize: () => ScrcpySize;
  readonly #active = new Map<number, bigint>();
  readonly #last = new Map<number, { x: number; y: number; width: number; height: number }>();
  readonly #mouseAsTouch: boolean;

  constructor(
    controller: ScrcpyControlMessageWriter,
    canvas: HTMLCanvasElement,
    getSize: () => ScrcpySize,
    options: { mouseAsTouch?: boolean } = {},
  ) {
    this.#controller = controller;
    this.#canvas = canvas;
    this.#getSize = getSize;
    this.#mouseAsTouch = options.mouseAsTouch === true;
  }

  #size(): ScrcpySize | null {
    const { width, height } = this.#getSize();
    if (!Number.isFinite(width) || !Number.isFinite(height)) return null;
    if (width <= 0 || height <= 0) return null;
    return { width: Math.round(width), height: Math.round(height) };
  }

  #position(e: { clientX: number; clientY: number }): {
    x: number;
    y: number;
    width: number;
    height: number;
  } | null {
    const size = this.#size();
    if (!size) return null;
    const rect = this.#canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    // The canvas uses object-fit: contain, so in fullscreen / fill modes the
    // picture may be letterboxed inside the element box. Map pointer
    // coordinates against the picture rect, not the element box.
    const scale = Math.min(
      rect.width / size.width,
      rect.height / size.height,
    );
    const drawWidth = size.width * scale;
    const drawHeight = size.height * scale;
    const left = rect.left + (rect.width - drawWidth) / 2;
    const top = rect.top + (rect.height - drawHeight) / 2;
    const nx = clamp((e.clientX - left) / drawWidth, 0, 1);
    const ny = clamp((e.clientY - top) / drawHeight, 0, 1);
    return {
      x: Math.round(nx * size.width),
      y: Math.round(ny * size.height),
      width: size.width,
      height: size.height,
    };
  }

  #pointerId(e: ScrcpyPointerLike): bigint {
    // scrcpy uses -1 for a mouse pointer and unique positive-ish ids for
    // fingers. Browser pointerId is already unique per active pointer.
    if (e.pointerType === "mouse") {
      // Game mode: a mouse click should land as a finger tap (many games
      // ignore mouse pointer events), not as a mouse pointer.
      return this.#mouseAsTouch ? BigInt(1) : BigInt(-1);
    }
    return BigInt(Math.trunc(e.pointerId));
  }

  #touch(
    action: AndroidMotionAction,
    e: ScrcpyPointerLike,
  ): Promise<void> | null {
    const pos = this.#position(e);
    if (!pos) return null;
    if (action !== AndroidMotionEventAction.HoverMove) this.#last.set(e.pointerId, pos);
    const pressure =
      e.pressure > 0 ? clamp(e.pressure, 0, 1) : e.buttons ? 1 : 0;
    // actionButton is the mouse button that caused this event (Android
    // MOTION_EVENT button masks: primary=1, secondary=2, tertiary=4). Touch
    // has no buttons; DOM PointerEvent.button uses 0/1/2 for primary/middle/
    // secondary, which is why middle has to be remapped to 4.
    const actionButton =
      e.pointerType === "mouse" && !this.#mouseAsTouch
        ? e.button === 0
          ? 1
          : e.button === 1
          ? 4
          : e.button === 2
          ? 2
          : e.button === 3
          ? 8
          : e.button === 4
          ? 16
          : 0
        : 0;
    return this.#controller
      .injectTouch({
        action,
        pointerId: this.#pointerId(e),
        pointerX: pos.x,
        pointerY: pos.y,
        videoWidth: pos.width,
        videoHeight: pos.height,
        pressure,
        actionButton,
        buttons: this.#mouseAsTouch && e.pointerType === "mouse"
          ? 0
          : e.buttons & 0xffffffff,
      })
      .catch(() => {
        /* control stream closed during teardown */
      });
  }

  /** Lift every pointer still down (e.g. after pointer lock swallowed a
   * pointerup) so later clicks are not ignored as duplicates. */
  reset(): void {
    for (const [browserId, pointerId] of this.#active) {
      const pos = this.#last.get(browserId);
      this.#active.delete(browserId);
      if (!pos) continue;
      void this.#controller
        .injectTouch({
          action: AndroidMotionEventAction.Up,
          pointerId,
          pointerX: pos.x,
          pointerY: pos.y,
          videoWidth: pos.width,
          videoHeight: pos.height,
          pressure: 0,
          actionButton: 0,
          buttons: 0,
        })
        .catch(() => {
          /* control stream closed */
        });
    }
    this.#last.clear();
  }

  pointerDown(e: ScrcpyPointerLike): void {
    if (this.#active.has(e.pointerId)) {
      // Stale entry (pointerup was lost, e.g. while pointer lock engaged):
      // lift it and start a fresh pointer instead of ignoring the click.
      const stale = this.#active.get(e.pointerId);
      this.#active.delete(e.pointerId);
      const pos = this.#last.get(e.pointerId);
      if (stale !== undefined && pos) {
        void this.#controller
          .injectTouch({
            action: AndroidMotionEventAction.Up,
            pointerId: stale,
            pointerX: pos.x,
            pointerY: pos.y,
            videoWidth: pos.width,
            videoHeight: pos.height,
            pressure: 0,
            actionButton: 0,
            buttons: 0,
          })
          .catch(() => {
            /* control stream closed */
          });
      }
    }
    this.#active.set(e.pointerId, this.#pointerId(e));
    try {
      this.#canvas.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events / already released */
    }
    // scrcpy's server turns ACTION_DOWN into ACTION_POINTER_DOWN (and
    // ACTION_UP into ACTION_POINTER_UP) when more than one pointer is down,
    // computing the pointer index itself. Sending PointerDown/PointerUp from
    // the browser would leave the pointer-index bits at 0.
    void this.#touch(AndroidMotionEventAction.Down, e);
  }

  pointerMove(e: ScrcpyPointerLike): void {
    if (!this.#active.has(e.pointerId)) {
      // Mouse hover (and pen hover) still reports movement to Android.
      if (e.pointerType === "mouse" && e.buttons === 0 && !this.#mouseAsTouch) {
        void this.#touch(AndroidMotionEventAction.HoverMove, e);
      }
      return;
    }
    void this.#touch(AndroidMotionEventAction.Move, e);
  }

  pointerUp(e: ScrcpyPointerLike): void {
    if (!this.#active.has(e.pointerId)) return;
    this.#active.delete(e.pointerId);
    try {
      this.#canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    void this.#touch(AndroidMotionEventAction.Up, e);
  }

  pointerCancel(e: ScrcpyPointerLike): void {
    if (!this.#active.has(e.pointerId)) return;
    this.#active.delete(e.pointerId);
    void this.#touch(AndroidMotionEventAction.Up, e);
  }

  wheel(e: ScrcpyWheelLike): void {
    const pos = this.#position(e);
    if (!pos) return;
    // scrcpy's scroll values are signed units, not pixels. Match the
    // canonical web client: one notch up/down per event, accumulated on the
    // device side by the version-specific scroll controller.
    const sx = -Math.sign(e.deltaX);
    const sy = -Math.sign(e.deltaY);
    if (sx === 0 && sy === 0) return;
    void this.#controller
      .injectScroll({
        pointerX: pos.x,
        pointerY: pos.y,
        videoWidth: pos.width,
        videoHeight: pos.height,
        scrollX: sx,
        scrollY: sy,
        buttons: 0,
      })
      .catch(() => {
        /* ignore */
      });
  }

}

/** Press+release a single Android key code. */
export function injectKeyTap(
  controller: ScrcpyControlMessageWriter,
  keyCode: AndroidKeyCode,
): Promise<void> {
  const base = {
    keyCode,
    repeat: 0,
    metaState: 0,
  } as const;
  return controller
    .injectKeyCode({ ...base, action: AndroidKeyEventAction.Down })
    .then(() =>
      controller.injectKeyCode({ ...base, action: AndroidKeyEventAction.Up }),
    )
    .catch(() => {
      /* control stream closed */
    });
}

export { AndroidKeyCode, AndroidKeyEventAction };

/** Map a browser KeyboardEvent.key to the Android key code to inject. */
export function keyCodeForKeyboardKey(key: string): AndroidKeyCode | null {
  switch (key) {
    case "Backspace":
      return AndroidKeyCode.Backspace;
    case " ":
      return AndroidKeyCode.Space;
    case "Enter":
      return AndroidKeyCode.Enter;
    case "Tab":
      return AndroidKeyCode.Tab;
    case "Escape":
      return AndroidKeyCode.Escape;
    case "ArrowUp":
      return AndroidKeyCode.ArrowUp;
    case "ArrowDown":
      return AndroidKeyCode.ArrowDown;
    case "ArrowLeft":
      return AndroidKeyCode.ArrowLeft;
    case "ArrowRight":
      return AndroidKeyCode.ArrowRight;
    case "Delete":
      return AndroidKeyCode.Delete;
    default:
      return null;
  }
}
