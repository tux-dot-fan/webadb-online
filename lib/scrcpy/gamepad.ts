// ── Browser gamepad → scrcpy ────────────────────────────────────────────────
//
// A gamepad plugged into the computer (USB, Bluetooth or 2.4 GHz dongle) is
// read with the Web Gamepad API and replayed as Android key events over the
// scrcpy control channel. scrcpy injects those events with the display it is
// mirroring, so when the session runs a virtual display (--new-display) the
// gamepad lands on that display rather than the phone's own screen.
//
// Android has no public way to forward a gamepad that is paired directly with
// the phone into a virtual display, so the controller has to be on the
// computer side — which is exactly what this module does.

import {
  AndroidKeyCode,
  AndroidKeyEventAction,
  type AndroidKeyEventMeta,
  type ScrcpyControlMessageWriter,
} from "@yume-chan/scrcpy";

/**
 * Gamepad key codes are not part of the AndroidKeyCode table exported by
 * @yume-chan/scrcpy, so the numeric AOSP values are listed here.
 * https://developer.android.com/reference/android/view/KeyEvent
 */
const KEYS = {
  ButtonA: 96,
  ButtonB: 97,
  ButtonX: 99,
  ButtonY: 100,
  ButtonL1: 102,
  ButtonR1: 103,
  ButtonL2: 104,
  ButtonR2: 105,
  ButtonThumbL: 106,
  ButtonThumbR: 107,
  ButtonStart: 108,
  ButtonSelect: 109,
  ButtonMode: 110,
  DpadUp: AndroidKeyCode.ArrowUp,
  DpadDown: AndroidKeyCode.ArrowDown,
  DpadLeft: AndroidKeyCode.ArrowLeft,
  DpadRight: AndroidKeyCode.ArrowRight,
  DpadCenter: AndroidKeyCode.AndroidDPadCenter,
  Back: AndroidKeyCode.AndroidBack,
  Home: AndroidKeyCode.AndroidHome,
} as const;

/** Standard Gamepad mapping (`gamepad.mapping === "standard"`) button index. */
const BUTTON_MAP: Record<number, AndroidKeyCode> = {
  0: KEYS.ButtonA as AndroidKeyCode,
  1: KEYS.ButtonB as AndroidKeyCode,
  2: KEYS.ButtonX as AndroidKeyCode,
  3: KEYS.ButtonY as AndroidKeyCode,
  4: KEYS.ButtonL1 as AndroidKeyCode,
  5: KEYS.ButtonR1 as AndroidKeyCode,
  6: KEYS.ButtonL2 as AndroidKeyCode,
  7: KEYS.ButtonR2 as AndroidKeyCode,
  8: KEYS.ButtonSelect as AndroidKeyCode,
  9: KEYS.ButtonStart as AndroidKeyCode,
  10: KEYS.ButtonThumbL as AndroidKeyCode,
  11: KEYS.ButtonThumbR as AndroidKeyCode,
  12: KEYS.DpadUp as AndroidKeyCode,
  13: KEYS.DpadDown as AndroidKeyCode,
  14: KEYS.DpadLeft as AndroidKeyCode,
  15: KEYS.DpadRight as AndroidKeyCode,
  16: KEYS.Home as AndroidKeyCode,
  17: KEYS.ButtonThumbR as AndroidKeyCode,
};

/** Left stick → D-pad. Press threshold is lower than release (hysteresis). */
const STICK_PRESS = 0.55;
const STICK_RELEASE = 0.35;

export interface ConnectedGamepad {
  index: number;
  id: string;
  mapping: string;
}

/** Gamepads the browser currently sees. Browsers hide pads until a button is pressed. */
export function listGamepads(): ConnectedGamepad[] {
  if (typeof navigator === "undefined" || !navigator.getGamepads) return [];
  const out: ConnectedGamepad[] = [];
  for (const pad of navigator.getGamepads()) {
    if (!pad || !pad.connected) continue;
    out.push({ index: pad.index, id: pad.id, mapping: pad.mapping });
  }
  return out;
}

export interface GamepadForwardingOptions {
  /** Index of the pad to read; null/undefined falls back to the first connected pad. */
  getIndex?: () => number | null;
  /**
   * True when a gamepad button / stick direction is bound in the touch key
   * map (codes "pad:0", "stick:up" …). Those are handled as touches there,
   * so they must not also be sent as key events.
   */
  isCodeConsumed?: (code: string) => boolean;
  onLog?: (line: string) => void;
}

/**
 * Start forwarding a computer gamepad to the phone. Returns a cleanup
 * function that releases every key still held down and stops polling.
 */
export function attachGamepadForwarding(
  controller: ScrcpyControlMessageWriter,
  options: GamepadForwardingOptions = {},
): () => void {
  const held = new Set<AndroidKeyCode>();
  const log = options.onLog ?? (() => {});
  let stopped = false;

  const send = (keyCode: AndroidKeyCode, action: AndroidKeyEventAction) => {
    void controller
      .injectKeyCode({
        keyCode,
        action,
        repeat: 0,
        metaState: 0 as AndroidKeyEventMeta,
      })
      .catch(() => {
        /* control stream closed */
      });
  };

  const setHeld = (keyCode: AndroidKeyCode, down: boolean) => {
    if (down && !held.has(keyCode)) {
      held.add(keyCode);
      send(keyCode, AndroidKeyEventAction.Down);
    } else if (!down && held.has(keyCode)) {
      held.delete(keyCode);
      send(keyCode, AndroidKeyEventAction.Up);
    }
  };

  const readPad = (): Gamepad | null => {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    const wanted = options.getIndex?.();
    if (wanted != null && pads[wanted]?.connected) return pads[wanted];
    for (const pad of pads) {
      if (pad && pad.connected) return pad;
    }
    return null;
  };

  let warnedNoPad = false;
  let lastFrame = 0;

  const poll = (now: number) => {
    if (stopped) return;
    // Poll at ~60 Hz; browsers update gamepad state per frame.
    if (now - lastFrame >= 16) {
      lastFrame = now;
      const pad = readPad();
      if (!pad) {
        if (!warnedNoPad) {
          warnedNoPad = true;
          log("gamepad: none connected");
        }
      } else {
        if (warnedNoPad) {
          warnedNoPad = false;
          log(`gamepad: ${pad.id}`);
        }
        // Buttons.
        for (let i = 0; i < pad.buttons.length && i < 18; i++) {
          const keyCode = BUTTON_MAP[i];
          const button = pad.buttons[i];
          if (!keyCode || !button) continue;
          if (options.isCodeConsumed?.(`pad:${i}`)) continue;
          const down = button.pressed || button.value > 0.5;
          setHeld(keyCode, down);
        }
        // Left stick → D-pad with hysteresis.
        const x = pad.axes[0] ?? 0;
        const y = pad.axes[1] ?? 0;
        const leftMapped = options.isCodeConsumed?.("stick:left") === true;
        const rightMapped = options.isCodeConsumed?.("stick:right") === true;
        const upMapped = options.isCodeConsumed?.("stick:up") === true;
        const downMapped = options.isCodeConsumed?.("stick:down") === true;
        const leftDown = held.has(KEYS.DpadLeft as AndroidKeyCode);
        const rightDown = held.has(KEYS.DpadRight as AndroidKeyCode);
        if (!leftMapped) {
          setHeld(
            KEYS.DpadLeft as AndroidKeyCode,
            x < -(leftDown ? STICK_RELEASE : STICK_PRESS),
          );
        }
        if (!rightMapped) {
          setHeld(
            KEYS.DpadRight as AndroidKeyCode,
            x > (rightDown ? STICK_RELEASE : STICK_PRESS),
          );
        }
        const upDown = held.has(KEYS.DpadUp as AndroidKeyCode);
        const downDown = held.has(KEYS.DpadDown as AndroidKeyCode);
        if (!upMapped) {
          setHeld(
            KEYS.DpadUp as AndroidKeyCode,
            y < -(upDown ? STICK_RELEASE : STICK_PRESS),
          );
        }
        if (!downMapped) {
          setHeld(
            KEYS.DpadDown as AndroidKeyCode,
            y > (downDown ? STICK_RELEASE : STICK_PRESS),
          );
        }
      }
    }
    requestAnimationFrame(poll);
  };
  const frame = requestAnimationFrame(poll);

  const onBlur = () => {
    for (const keyCode of held) {
      send(keyCode, AndroidKeyEventAction.Up);
    }
    held.clear();
  };
  window.addEventListener("blur", onBlur);

  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    window.removeEventListener("blur", onBlur);
    onBlur();
  };
}
