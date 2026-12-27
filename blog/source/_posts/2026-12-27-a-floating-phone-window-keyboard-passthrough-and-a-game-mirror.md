---
title: A floating phone window, keyboard passthrough, and a game mirror
date: 2026-12-27 01:00:00 UTC
tags:
  - scrcpy
  - pip
  - keyboard
  - gamepad
  - upstream
---

Eight commits landed on webadb.online on 26 December, all inside the browser's
side of the scrcpy pipeline. The screen mirror stopped being a tab you have to
watch: it holds a Screen Wake Lock, floats into a resizable always-on-top
window, sends raw Android key events when passthrough is on, and dies less
often on laptop CPUs because the default profile is now 720p / 30 fps / 4 Mbps.
A new `/tools/game-mirror` page goes further — a virtual display launched
straight into an installed game, a realtime decoder profile, computer gamepad
forwarding through the Web Gamepad API, and `wm size` aspect-ratio presets for
the phone's own panel. Upstream `yume-chan/ya-webadb` also moved twice since
the last post: `pm disable-user` / `enable` helpers (`98f59d4`, PR #883) and a
high-precision mouse wheel in the AOA HID mouse (`eac234f`, PR #884). Today is
Sunday, so the weekly Chrome Direct Sockets recheck was skipped.

## The default got cheaper: `08c6cd8`

The first commit after noon is a fix that is really a product decision. The
pipeline's defaults in `lib/scrcpy/pipeline.ts` were native resolution at
whatever frame rate the device offered, 8 Mbps:

```diff
-    videoBitRate: opts.videoBitRate ?? 8_000_000,
-    maxSize: opts.maxSize ?? 0,
-    maxFps: opts.maxFps ?? 0,
+    videoBitRate: opts.videoBitRate ?? 4_000_000,
+    maxSize: opts.maxSize ?? 1280,
+    maxFps: opts.maxFps ?? 30,
```

The comment in the file explains why: `maxSize` caps the longer screen edge, so
a 20:9 phone at 1280 sends roughly 576×1280, which hardware WebCodecs decodes
comfortably in real time; at native resolution the video decoder falls behind
while the audio graph keeps playing, and sound drifts ahead of the picture. The
commit also adds `lib/scrcpy/quality.ts` with four named presets and a
`qualityOptionLabel()` formatter:

| key | `maxSize` | bitrate | fps | label |
|---|---|---|---|---|
| `smooth` | 960 | 2 Mbps | 30 | 540p |
| `balanced` (default) | 1280 | 4 Mbps | 30 | 720p |
| `sharp` | 2400 | 8 Mbps | 60 | 1080p |
| `native` | 0 | 12 Mbps | 60 | Native |

The other half of `08c6cd8` is an **audio gate** in `pipeline.ts`. Audio
packets arrive while the video decoder is still warming up; playing them
immediately makes sound lead the picture by the whole startup latency. The
pipeline now holds a single `pendingAudioConfig` plus the newest four data
packets (`pendingAudioData.length > 4 → shift()`), and opens the gate in the
same callback that logs `first frame rendered`:

```ts
log(`first frame rendered (${size.width}×${size.height})`);
// Start the audio at the same moment as the visible video. Any packets
// that arrived during decoder startup are history, not playback.
openAudioGate();
opts.onProgress?.("first-frame", `${size.width}×${size.height}`);
```

`flushAudioGate()` is also called once the audio metadata resolves, in case the
video's first frame won the race. `closeAudio()` clears both the pending config
and the pending array so a stop mid-startup cannot leak packets into the next
session.

## The local screen stays awake: `392fb66`

`lib/use-wake-lock.ts` is a 76-line hook, `useWakeLock(active: boolean)`, now
called by both `ScreencastPanel` and `ScrcpyTool` with
`useWakeLock(status === "running")`. The Screen Wake Lock API is not just
`navigator.wakeLock.request("screen")`: the browser releases the sentinel
whenever the tab is hidden, so the hook keeps a `sentinelRef`, re-acquires on
`visibilitychange`, and listens for the sentinel's own `release` event. If the
page hides while a request is in flight, the returned sentinel is released
immediately instead of being orphaned. `NotAllowedError` and `NotSupportedError`
are swallowed — staying awake is a convenience, and mirroring must keep working
on browsers that lack the API.

## Picture in picture straight from the canvas: `826f28b`

`lib/use-canvas-pip.ts` is the largest new file of the day at 384 lines, and it
exposes `useCanvasPip(canvasRef, active, fps)` → `{ supported, active, error,
toggle }`. The preferred path is Document Picture-in-Picture (Chrome, Edge,
Opera): `window.documentPictureInPicture.requestWindow()` opens a real desktop
window that stays on top and keeps rendering while the browser tab is hidden.
The hook builds its own tiny document inside that window — black background, a
flex `.root`, an `<img>`/canvas `.mirror` with `object-fit: contain`, and a
pill of 27 px round buttons at `top: 8px; right: 8px` that fade from 0.78 to 1
on hover for resize and close.

The important design choice is *mirroring* rather than moving. Each frame is
drawn from the scrcpy canvas into the PiP window with `drawImage()`, so the
original stage in the tab keeps receiving pointer and keyboard input. The
`fps` argument is the target redraw rate; the tools pass
`Math.max(30, SCRCPY_QUALITY[qualityKey].maxFps)`, and the game mirror passes
its fixed 60. The fallback for browsers with video PiP but not Document PiP is
`canvas.captureStream()` feeding an off-screen `<video>` parked at
`position: fixed; left: -9999px; width: 1px; height: 1px; opacity: 0`.

UI-wise both surfaces only render the button when `pip.supported` is true. The
Screencast panel toggles between "Picture in picture" and "Exit picture in
picture"; the tool bar (`ScrcpyTool.tsx`) uses the same `tk-btn tk-btn-sm`
treatment as the other mirror controls next to the volume slider.

## Screen off and keyboard passthrough: `a021b95`, `e477320`, `4e3d451`

`a021b95` adds a "Screen off" toggle to `ScrcpyTool` — `controller.setDisplayPower(next)`
over the scrcpy control channel, with an optimistic `setScreenOn(next)` that is
reverted if the call rejects. The state resets to on at start and stop.

Keyboard passthrough is the more interesting one. `lib/scrcpy/keyboard-passthrough.ts`
(188 lines) exports `attachKeyboardPassthrough(controller, { onEscape })`. When
active, it registers capture-phase listeners on `window` and forwards almost
every key as a raw Android `KeyEvent` — down *and* up, with a modifier mask —
instead of relying on the canvas key handler's `injectText()` path. That's
what makes Ctrl+C, Ctrl+V, Ctrl+Z, Ctrl+A, arrows, Tab and games work: text
injection can only type characters, whereas key codes are shortcuts.

The mapping walks the `AndroidKeyCode` enum from `@yume-chan/scrcpy`, whose
members already use the same names as `KeyboardEvent.code` (`KeyA`, `Digit1`,
`ShiftLeft`, `NumpadAdd`, `ArrowUp`), so `e.code` is a direct table lookup with
a small key-name switch as fallback:

```ts
const metaState = metaStateForKeyboardEvent(e); // SHIFT 0x1, ALT 0x2,
                                                // CTRL 0x1000, META 0x10000
pressed.set(e.code || e.key, { keyCode, metaState });
send(keyCode, AndroidKeyEventAction.Down, metaState, e.repeat ? 1 : 0);
```

Keys that resolve to no key code but produce a single printable character
without modifiers fall back to `controller.injectText(e.key)`. Every
non-Escape key gets `preventDefault()` + `stopPropagation()` +
`stopImmediatePropagation()`, so the browser never scrolls, tabs, zooms or
opens find. **Escape is deliberately left alone**: it calls `onEscape` (which
turns passthrough off) but does not `preventDefault()`, so it still closes
fullscreen or hits the page handler. The cleanup path — returned by the hook
effect, plus a `blur` listener — sends an `Up` for every entry still in the
`pressed` map so the phone cannot be left with a stuck modifier.

`e477320` wired the toggle into the control surface first, gated on
`isControl`; `4e3d451` removed that gate (`if (!keyboardPassthrough || status !== "running") return;`)
so the plain screen-mirror tool gets passthrough too. The `ScreencastPanel`
canvas handler now starts with `if (keyboardPassthrough) return;` so the two
keyboard paths never double-send.

## The game mirror: `0b79451`

A new single-page tool lands at `/tools/game-mirror/` with zh-CN and ja
translations, a `game-mirror` registry entry (`risk: "caution"`, 🎮, related to
`screen-mirror` and `phone-control`), `GameMirrorPage.tsx` and a `GameMirror`
wrapper around `ScrcpyTool` in `mode="game"`. It is not just a copy of the
mirror page — it changes the pipeline options:

- **Realtime profile.** `lowLatency: true` turns on three things in
  `startScrcpy`: `videoCodecOptions: "i-frame-interval=1"` (a keyframe every
  second so recovery does not wait), `audioBitRate: 192_000`, and
  `audioLeadSeconds: 0.02` (20 ms instead of the default scheduling lead).
  The `WebCodecsVideoDecoder` is constructed with
  `{ hardwareAcceleration: "prefer-hardware", optimizeForLatency: true }`.
- **Floor settings.** `GAME_MAX_FPS = 60`, `GAME_VIDEO_BITRATE = 8_000_000`,
  and `maxSize` is `Math.max(resWidth, resHeight)` of the chosen resolution.
- **Advanced mode → virtual display.** With Advanced on, the session passes
  `newDisplay: "${resWidth}x${resHeight}/${resDpi}"` and
  `vdSystemDecorations: false` to scrcpy, creating a virtual display. Defaults
  are 1280×720 at 240 DPI; inputs are clamped to 320–3840, 240–2160 and
  120–640 via `clampResolution()`. The tool lists third-party packages with
  `listInstalledPackages(session, { includeSystem: false })` and launches the
  picked one inside the virtual display with
  `controller.startApp(name, { forceStop: true })`.

The old quality dropdown is hidden in game mode and replaced by the width ×
height × DPI inputs.

## Gamepad forwarding and `wm size` presets: `e1d66c7`

The last commit of the day adds `lib/scrcpy/gamepad.ts` and
`lib/scrcpy/display-size.ts`.

The gamepad module reads a pad plugged into the computer with the Web Gamepad
API and replays it as Android key events through the scrcpy control channel —
which means the events land on the display scrcpy is mirroring, i.e. the
virtual display when Advanced mode is on. Android has no public way to forward
a controller that is paired directly with the phone into a virtual display, so
this is the only way that works. `listGamepads()` exposes connected pads for a
picker, and `attachGamepadForwarding(controller, { getIndex })` maps the
standard mapping's 18 button indices to AOSP key codes (not all are in
`AndroidKeyCode`, so the numeric values are listed in the file: ButtonA = 96,
B = 97, X = 99, Y = 100, L1 = 102, R1 = 103, L2 = 104, R2 = 105, thumb L/R =
106/107, Start = 108, Select = 109, Mode = 110; D-pad uses the arrow codes
plus `AndroidDPadCenter`, `AndroidBack` and `AndroidHome`). Polling runs on
`requestAnimationFrame` throttled to ~60 Hz (`now - lastFrame >= 16`). The left
stick drives the D-pad with hysteresis — `STICK_PRESS = 0.55`,
`STICK_RELEASE = 0.35` — so a stick resting near the threshold does not
chatter. A `held` Set guarantees only one Down/Up pair per key, and both the
window `blur` handler and the cleanup function release everything still held.

Because Chrome only exposes a gamepad after its first button press, the tool
refreshes the pad list on `gamepadconnected` / `gamepaddisconnected` and also
polls `listGamepads()` once a second while the game tool is mounted.

The second file is a different approach to aspect ratios. scrcpy's `--max-size`
only downscales at the phone's aspect ratio and `--crop` throws pixels away, so
to mirror the phone at 16:9, 21:9 or 32:9 the *logical display* has to change.
`lib/scrcpy/display-size.ts` wraps `adb shell wm size` through the shell
protocol (using `procPromise.wait().toString()`, not the raw byte buffer):

```ts
export async function applyScreenSize(session, width, height): Promise<WmSizeState> {
  const previous = await readWmSize(session);         // Physical size + Override size
  await runShell(session, ["wm", "size", `${width}x${height}`]);
  return previous;
}
```

`restoreScreenSize()` re-applies a previous override if one existed, otherwise
`wm size reset` — the override is persistent across sessions on the device, so
`ScrcpyTool` stores the returned `WmSizeState` in `screenSizePrevRef` and calls
restore on stop *and* on start failure. It waits 350 ms after applying the
size so the display relayouts before capture begins. In physical-screen mode
the tool offers eleven landscape presets — 16:9 at 1280×720 and 1920×1080, 18:9
2160×1080, 19.5:9 2340×1080, 20:9 2400×1080, 21:9 2560×1080, 21:9 QHD
3440×1440, 32:9 3840×1080, 16:10 1920×1200, 3:2 2160×1440, 4:3 1440×1080 —
plus custom width × height. Switching Advanced mode on swaps a default
"original" selection to 16:9, since the phone's own aspect ratio is meaningless
for a virtual display.

## Upstream: package enable/disable and a high-res wheel

Two ya-webadb PRs merged after the last post's snapshot of `3722d66`:

- [`98f59d4`](https://github.com/yume-chan/ya-webadb/commit/98f59d4) (25 Dec,
  PR #883) adds `PackageManager.disableUser()` and `PackageManager.enable()`,
  which run `cmd package disable-user` / `cmd package enable` and assert the
  output contains `new state: disabled-user` or `new state: enabled`. Both take
  an optional `{ user: SingleUser }` — the code throws "Only numeric user IDs
  are supported before API level 28". The commit also factors the repeated
  `#apiLevel` branch into a private `#spawn(command, cmdApiLevel)` helper and
  reuses it in `path` (28) and `install-commit` (26). webadb does its own
  `pm` calls in the App Manager panel rather than through this class, so this
  is a library-surface change today, not a UI change.
- [`eac234f`](https://github.com/yume-chan/ya-webadb/commit/eac234f) (26 Dec,
  PR #884) teaches the AOA `HidMouse` a high-precision wheel. The report grows
  from 5 to 6 bytes (`REPORT_SIZE = 6`), gains an explicit Report ID 1, and
  describes a second Report ID 2 carrying the HID Resolution Multiplier
  feature: `WheelResolutionMultiplier = 100`. `writeInputReport` multiplies
  `scrollX` / `scrollY` (now expressed in notches, range ±1.27) by 100 and
  rejects values outside ±127, and `setScrollDeltas()` validates the same
  range. The same commit refactors the ten-point touchscreen descriptor into
  `HidTouchScreen.getDescriptor({ supportsCancel })` — the Windows 8 vendor
  tail is now opt-in, with a comment explaining that Linux's `hid-multitouch`
  releases contacts if a Win-8-certified device goes quiet for 100 ms, which
  jitter on a wireless or remote link can trigger. Since webadb's HID tools
  jump from the pinned `@yume-chan/adb` 3.0.0-beta.1 rather than a released
  version, neither PR changes current runtime behaviour here.

## What this means for webadb.online

Yesterday's post was CSS; today's is the whole reason tools pages exist — a
person holding a phone and a laptop. The screen mirror now behaves like a
desktop window (wake lock, PiP with mirroring rather than relocating the
canvas, screen-off toggle, raw key-event passthrough that leaves Escape to the
browser), and the game mirror is the first tool with a virtual display and a
controller path, which is where `--new-display` stops being a scrcpy flag and
becomes a feature. None of it required a ya-webadb upgrade: the two upstream
commits are additive and sit on top of the pinned version, so the next
`@yume-chan/*` bump will pick up `enable()` / `disableUser()` and the
high-resolution wheel descriptor but does not need to land for today's pages
to work. The two paths most worth watching on a real phone are the gamepad
hysteresis and the `wm size` restore, since both depend on device timing that
no browser-side test can fake.
