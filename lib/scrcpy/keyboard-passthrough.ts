// ── Keyboard passthrough ────────────────────────────────────────────────────
//
// When passthrough is on, every key except Escape is sent to the phone as a
// raw Android KeyEvent (down and up, with modifier meta state). The browser
// never sees those keys: the listener runs in the window capture phase and
// calls preventDefault() + stopImmediatePropagation(). Escape is deliberately
// left alone so it can close fullscreen or turn passthrough off.
//
// This is the "scrcpy keyboard mode" equivalent: unlike injectText(), key
// codes make shortcuts (Ctrl+C, Ctrl+V, Ctrl+Z, Ctrl+A…), arrows, Tab and
// games work, not only text fields.

import {
  AndroidKeyCode,
  AndroidKeyEventAction,
  type AndroidKeyEventMeta,
  type ScrcpyControlMessageWriter,
} from "@yume-chan/scrcpy";

const META_SHIFT_ON = 0x1;
const META_ALT_ON = 0x2;
const META_CTRL_ON = 0x1000;
const META_META_ON = 0x10000;

/** Android KeyEvent meta state for the modifier keys currently held down. */
export function metaStateForKeyboardEvent(e: KeyboardEvent): AndroidKeyEventMeta {
  let state = 0;
  if (e.shiftKey) state |= META_SHIFT_ON;
  if (e.altKey) state |= META_ALT_ON;
  if (e.ctrlKey) state |= META_CTRL_ON;
  if (e.metaKey) state |= META_META_ON;
  return state as AndroidKeyEventMeta;
}

/**
 * Map KeyboardEvent.code (physical key) to AndroidKeyCode. The enum already
 * uses the same names as the DOM code values (KeyA, Digit1, ShiftLeft,
 * NumpadAdd, ArrowUp…), so this is mostly a lookup.
 */
export function keyCodeForKeyboardCode(code: string): AndroidKeyCode | null {
  if (!code) return null;
  const table = AndroidKeyCode as unknown as Record<string, unknown>;
  const value = table[code];
  return typeof value === "number" ? (value as AndroidKeyCode) : null;
}

function androidKeyCodeForEvent(e: KeyboardEvent): AndroidKeyCode | null {
  return (
    keyCodeForKeyboardCode(e.code) ??
    // Fall back to the key name for synthetic events / unusual layouts.
    keyCodeForKeyboardKeyName(e.key)
  );
}

function keyCodeForKeyboardKeyName(key: string): AndroidKeyCode | null {
  switch (key) {
    case "Backspace":
      return AndroidKeyCode.Backspace;
    case " ":
      return AndroidKeyCode.Space;
    case "Enter":
      return AndroidKeyCode.Enter;
    case "Tab":
      return AndroidKeyCode.Tab;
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

export interface KeyboardPassthroughOptions {
  /** Called when the user presses Escape; used to leave passthrough mode. */
  onEscape?: () => void;
}

/**
 * Attach window-level keyboard capture for a scrcpy controller.
 * Returns a cleanup function that detaches the listeners and releases any
 * keys still held down, so the phone does not get a stuck modifier.
 */

// Typing into a text field (e.g. naming a kit or a dialog field) must stay
// in the page instead of being forwarded to the phone.
function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select";
}

export function attachKeyboardPassthrough(
  controller: ScrcpyControlMessageWriter,
  options: KeyboardPassthroughOptions = {},
): () => void {
  const pressed = new Map<
    string,
    { keyCode: AndroidKeyCode; metaState: AndroidKeyEventMeta }
  >();

  const isEscape = (e: KeyboardEvent) => e.key === "Escape" || e.code === "Escape";

  const send = (
    keyCode: AndroidKeyCode,
    action: AndroidKeyEventAction,
    metaState: AndroidKeyEventMeta,
    repeat = 0,
  ) => {
    void controller
      .injectKeyCode({ keyCode, action, repeat, metaState })
      .catch(() => {
        /* control stream closed during teardown */
      });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (isEditableTarget(e.target)) return;
    if (isEscape(e)) {
      options.onEscape?.();
      // Do not forward Escape to the phone or let the page key handler see
      // it, but deliberately do not preventDefault: Escape still closes
      // fullscreen and reaches the browser.
      e.stopPropagation();
      e.stopImmediatePropagation();
      return;
    }

    // Keep the browser from scrolling, tabbing, zooming, opening find, etc.
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    const keyCode = androidKeyCodeForEvent(e);
    if (keyCode !== null) {
      const metaState = metaStateForKeyboardEvent(e);
      pressed.set(e.code || e.key, { keyCode, metaState });
      send(
        keyCode,
        AndroidKeyEventAction.Down,
        metaState,
        e.repeat ? 1 : 0,
      );
      return;
    }

    // Unmapped printable key: send its text. Modifier combinations need a
    // real key code, so don't invent text for those.
    if (
      e.key.length === 1 &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      void controller.injectText(e.key).catch(() => {
        /* ignore */
      });
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (isEscape(e) || isEditableTarget(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    const id = e.code || e.key;
    const held = pressed.get(id);
    pressed.delete(id);
    const keyCode = held?.keyCode ?? androidKeyCodeForEvent(e);
    if (keyCode === null) return;
    send(keyCode, AndroidKeyEventAction.Up, metaStateForKeyboardEvent(e));
  };

  const releaseAll = () => {
    for (const [id, held] of pressed) {
      send(held.keyCode, AndroidKeyEventAction.Up, 0);
      pressed.delete(id);
    }
  };

  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("blur", releaseAll);

  return () => {
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("blur", releaseAll);
    releaseAll();
  };
}
