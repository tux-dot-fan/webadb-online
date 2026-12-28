---
title: Key mapping, mouse look, and one control dialog for the game mirror
date: 2026-12-28 01:00:00 UTC
tags:
  - scrcpy
  - gamepad
  - keymap
  - pointer-lock
  - tools
---

Thirty-seven commits landed on webadb.online on 27 December, `daa9e84` at
10:04 to `2554ca4` at 23:48 (+0800), and every one of them belongs to the game
mirror. The tool shipped the day before as a virtual display plus a gamepad
forwarder; yesterday it grew the thing a game actually needs: keyboard keys
turned into touches at coordinates you drag onto the picture, mouse-look for
shooters, gamepad buttons as markers, starter kits for seven game genres, JSON
export/import with a PNG of the layout, and — after the tool's floating button
was tried as a menu, then as a submenu tree — a single tabbed control dialog
with a left category rail. 5,595 lines added across 24 files, of which 2,364
are in `components/tools/ScrcpyTool.tsx` and 507 in `app/tools.css`. The new
logic lives in four modules: `lib/scrcpy/keymap.ts` (548 lines),
`lib/scrcpy/mouselook.ts` (307), `lib/scrcpy/keymap-presets.ts` (401) and
`lib/scrcpy/keymap-export.ts` (95). Today is Monday, so the weekly Direct
Sockets sweep ran too; it found nothing moved, and upstream `ya-webadb` has
had no commits since `eac234f` on 26 December, which yesterday's post already
covered.

## A key is a finger: `0e6d246`

`lib/scrcpy/keymap.ts` is the foundation. Phone games read `MotionEvent`
touches, not desktop key events, so a mapping binds a `KeyboardEvent.code` (the
physical key, so the layout of the user's keyboard does not matter) to a
normalised `(x, y)` inside the video picture:

```ts
export interface KeyMapping {
  id: string;
  code: string;      // "KeyW", "Space", "pad:0", "stick:up", "mouse:0"
  label: string;     // what the marker draws
  x: number;         // 0..1 of the video frame
  y: number;
  codes?: string[];  // present on a combo: all of these held together
}
```

`attachKeymapForwarding(controller, options)` hangs `keydown`/`keyup` listeners
on `window` and injects through the scrcpy control channel. Finger identity is
the part that has to be right: each mapping gets `BigInt(100 + index)` where
`index` is its position in the mapping array, so two keys held at once are two
distinct Android pointers rather than one pointer jumping between points. A
`keydown` sends `injectTouch({ action: Down, pointerId, pointerX: mapping.x *
width, ... })`; the matching `keyup` sends `Up` at the same point. `e.repeat`
is ignored so a held key does not re-fire, and `e.code === "Escape"` is left
alone on purpose — Escape belongs to the browser, and the game mirror's
fullscreen exit already depends on it.

The listeners are gated twice. `isPaused()` (wired to `keyMapCapturing` in
`ScrcpyTool`) stops injection while the user is binding a key, and
`isEditableTarget(e.target)` returns early for `input`, `textarea`, `select`
and `contenteditable` — otherwise naming a kit in the dialog would type
`KeyW` into the game and `W` into the text field. The same guard was copied
into `lib/scrcpy/keyboard-passthrough.ts` in `245914c`, closing a hole where a
saved-command dialog field could leak keystrokes to the phone.

Markers are rendered in a layer normalised to the *picture* rect, not the
canvas element: the canvas is `object-fit: contain`, so a fullscreen 20:9
stream inside a 16:9 monitor has bars, and a marker placed at 0.9, 0.9 of the
element would sit off the game. Mappings persist in `localStorage` under
`webadb.online:keymap`; `loadKeyMappings()` clamps `x` and `y` into `0..1` on
read so a hand-edited or truncated file can't inject outside the video.

## Combos own their keys: `60d8541` and `b6c4454`

Map `W`, `A` and then add a `W+A` combo, and a naive implementation sends
three touches when you press both keys: `W`, `A`, and the diagonal point.
`reconcile()` in `keymap.ts` fixes that. Every mapped key is tracked in a
`keysDown` set; on every key event, combos whose `codes` are all held are
collected, sorted longest-first, and the keys they cover go into a `claimed`
set. `activeCombos` and `activeSingles` are two `Map`s of pointers that were
actually injected. The reconcile pass does three things in order: lift any
combo that is no longer satisfied (and call `onTouch(..., false)` so its ring
goes out), lift any single whose key is now claimed or no longer down, then
press the newly satisfied combos and the remaining unclaimed singles:

```ts
const satisfied = combos
  .filter(({ mapping }) => mapping.codes!.every((code) => keysDown.has(code)))
  .sort((a, b) => b.mapping.codes!.length - a.mapping.codes!.length);
const claimed = new Set<string>();
satisfied.forEach(({ mapping }) => mapping.codes!.forEach((c) => claimed.add(c)));
```

Because the single-key pointer ids come from array index and the combo pointer
ids do the same, moving a mapping up or down the list changes which finger a
key owns — harmless within a session, and the localStorage model stores ids
separately from order, so nothing depends on it across reloads.

`b6c4454` added the stick centre. One marker with `code: "joystick:center"`,
label `◎`, drawn anywhere on the picture: when it exists, `isJoystickMovement`
returns true for `KeyW/A/S/D`, the four arrows, and the four WASD combos, and
the injection changes shape:

```ts
if (center && isJoystickMovement(mapping)) {
  touch(pointerId, AndroidMotionEventAction.Down, center);
  touch(pointerId, AndroidMotionEventAction.Move, mapping);
} else {
  touch(pointerId, AndroidMotionEventAction.Down, mapping);
}
```

That is the difference between a tap and a virtual thumbstick. With the centre
placed on the game's stick, pressing `W` puts the finger down where the stick
rests and slides it to the `W` point — which is what the game's own stick
gesture does. Pressing `W+D` slides to the diagonal midpoint. Without a centre
marker, the same keys tap their points, which is what a game with discrete
d-pad buttons wants. The release path is uniform: `Up` at the target point.
`isJoystickMovement` is a single exported helper so the single-key and combo
branches cannot drift apart.

## Mouse look for shooters: `2ad5e14`

Games rotate the camera from a *swipe* — a finger going down, moving, lifting
at the edge, and starting again — not from an absolute pointer. `mouselook.ts`
replays mouse deltas as exactly that cycle. `attachMouseLook(controller, {
element: canvas, ... })` tracks `document.pointerLockElement === element` and
listens to `mousemove`; each event contributes
`stepX = (movementX * sensitivity) / rect.width` normalised against the
rendered canvas. The look anchor is itself a mapping (`code: "mouse:look"`)
that the user drags, defaulting to `{ x: 0.62, y: 0.45 }` — right of centre for
a right-thumb look area. The finger lives at pointer id `BigInt(90)`.

The swipe cycle is in the edge check:

```ts
let nx = lookX + stepX;
let ny = lookY + stepY;
const atEdge = nx < EDGE_MIN || nx > EDGE_MAX || ny < EDGE_MIN || ny > EDGE_MAX;
if (atEdge) {
  // Swipe cycle: lift, restart from the anchor, continue turning.
  liftLook();
  lookDown = true;
  lookX = a.x; lookY = a.y;
  touch(BigInt(90), AndroidMotionEventAction.Down, lookX, lookY);
  nx = Math.min(EDGE_MAX, Math.max(EDGE_MIN, lookX + stepX));
}
```

`EDGE_MIN = 0.06`, `EDGE_MAX = 0.94`. Re-anchoring before applying the step
means the replayed finger never leaves the picture, and `liftLook()` calls
`onTouch(MOUSE_LOOK_CODE, ..., false)` so the look ring clears each time.

The pointer-lock interaction took three fixes to settle. `60d8541` made
**Enter** toggle pointer lock while mapping is on, without requesting or
leaving fullscreen and without injecting Enter to the phone — so you can stop
turning, click the floating button, and go back in. `112c328` moved all
post-start controls into that floating button because the toolbar is hidden in
fullscreen. And `112c328` also fixed the bug where clicks died after leaving
look mode: when pointer lock engages mid-click the browser swallows the
`pointerup`, leaving `ScrcpyCanvasInput.#active` holding a pointer that never
lifted. `reset()` now walks `#active` and injects `Up` for each stored
position, and is called when `mouseLocked` or `mouseLookOn` changes.

## Clicks land on the letterboxed picture, not the canvas box: `e34e6c5`

The worst bug of the day was a coordinate bug. `ScrcpyCanvasInput.#position()`
used to normalise against `getBoundingClientRect()`:

```ts
const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
const ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);
```

In windowed mode the canvas is sized to the video, so that is correct. In
*fill browser* or fullscreen it is `object-fit: contain`, so the picture sits
inside the element with bars and every click was offset — most visibly for
mapped mouse buttons, which are placed near the bottom-right corner where a
10% error quickly becomes "the wrong button". `e34e6c5` computes the centred
picture rect first:

```ts
const scale = Math.min(rect.width / size.width, rect.height / size.height);
const drawWidth = size.width * scale;
const drawHeight = size.height * scale;
const left = rect.left + (rect.width - drawWidth) / 2;
const top = rect.top + (rect.height - drawHeight) / 2;
```

The same module gained `mouseAsTouch` in `58dac5e`: in game mode a mouse click
is injected as a finger (`pointerId = 1`, `actionButton = 0`, `buttons = 0`,
hover suppressed), because many games ignore scrcpy's mouse pointer events
entirely. Without that flag a click was a `pointerId = -1` mouse event that the
game silently dropped.

Two more pointer-lock leaks followed. `315b191` and `841a07c` found that
`attachMouseButtons` installs a **capture-phase** `pointerdown` listener that
calls `stopPropagation()` when the clicked button has a `mouse:<n>` mapping;
without checking `document.pointerLockElement === options.element` inside the
listener, every canvas click outside look mode was swallowed. Since every kit
presets LMB, RMB and MMB, the symptom read as "clicks work until key mapping is
on, then nothing". The gate is now the same condition on both the `mousedown`
and the capture-phase `pointerdown`.

## Gamepads as markers too: `4e99209`, `caf8eac`

The capture step for "Add key" now accepts a controller: a pressed button
becomes `pad:<index>`, a left-stick direction becomes
`stick:up|down|left|right`. A polling loop in `keymap.ts` reads the pad on
`requestAnimationFrame` with hysteresis on the stick so a resting thumb does
not chatter. `lib/scrcpy/gamepad.ts` gained `isCodeConsumed` — buttons and
directions that are bound as markers are skipped by the *forwarding* path:

```ts
if (options.isCodeConsumed?.(`pad:${i}`)) continue;   // button
if (!leftMapped) setHeld(KEYS.DpadLeft as AndroidKeyCode, x < -(leftDown ? STICK_RELEASE : STICK_PRESS));
```

`caf8eac` was a Bluetooth fix. A pad that dropped and re-paired can leave a
stale slot at the remembered index whose `buttons` array never changes, and
both `readPad()` implementations trusted the index. They now require
`pads[wanted]?.connected` and fall back to the first connected pad. The dialog
polls every 50 ms while open and shows `Pressed: <label>` plus highlights the
matching chip; when nothing is found it says, in so many words, that Chrome
hides Bluetooth pads until the first button press.

Three controller presets landed in `keymap-presets.ts` (`841a07c`): Xbox,
PlayStation and Switch Pro. Positions are **shared** — the same `PAD_POINTS`
table of 17 buttons plus 4 stick directions — and only the labels differ, which
is the honest model: the browser exposes the standard mapping, so a Switch pad
and an Xbox pad report the same indices and differ in what's printed on the
plastic. `buildGamepadPresetMappings()` replaces only `isGamepadCode` entries,
so keyboard and mouse markers survive a controller preset switch.

## Starter kits and the left-hand block: `42b8098`, `d04c1b7`, `f9818e5`, `7d9d821`

Seven keyboard kits ship in `KEYMAP_PRESETS`: MOBA (Honor of Kings), PUBG
shooter, 3-finger shooter, 4-finger shooter, auto chess (Golden Spatula),
action RPG (Genshin-like) and an action-with-dodge (Honkai-like) layout. They
are `PresetPoint[]` of `[code, x, y]` in normalised video coordinates — a MOBA
kit is `dpad(0.15, 0.68, 0.09)` on the left plus `KeyJ` attack at 0.86, 0.78,
skill keys on an arc above it, `KeyB` shop at 0.07, 0.16.

Two later commits changed what "load a kit" means. `f9818e5` and `7d9d821`
gave every preset and every kit a default **left-hand block** (digits 1–6,
QWERTY / ASDFGH / ZXCVB rows, Tab, Caps, Shift, Ctrl, Alt, Space, arrows),
three default mouse markers, and the four WASD diagonal combos at the midpoint
of the matching single-key markers. `withDefaultMouseButtons()` adds only what
is missing:

```ts
const add = (code: string, label: string, x: number, y: number, codes?: string[]) => {
  if (next.some((item) => item.code === code)) return;
  ...
};
```

so a kit loaded after the user already dragged `KeyQ` somewhere else keeps the
user's `KeyQ`. The name is a holdover; the function fills combos and keys as
well as mouse buttons. `d04c1b7` added named user kits stored under
`webadb.online:keymap-kits` — save the current layout, pick it from a list,
delete it — and `mappingsFromKit()` re-issues ids on load so a kit loaded twice
does not produce duplicate React keys.

## Export, import, and a screenshot with the layout baked in: `ec577fd`, `58b6776`

Configs are JSON, tagged with a format and version so a wrong file is rejected
with a reason rather than merged:

```ts
{ format: "webadb-game-mirror-keymap", version: 1,
  resolution: "1280x720", mouseSensitivity: 1.2, mappings: [...] }
```

`parseKeymapExport()` throws `not-json`, `bad-format` or `empty`, clamps every
point into `0..1`, drops records missing `id`/`code`/`label`/`x`/`y`, and
keeps `codes` only when it is a real array of more than one string. Resolution
is recorded so the import notice can say what the layout was tuned for
(`Imported 41 keys (resolution 1280x720).`); positions are normalised, so the
config still works on a different phone. The round trip is covered by
`lib/scrcpy/keymap-export.test.ts`, wired into `npm test` as the second entry
after `lib/apk-package-name.test.ts` — including the rejection cases for `{}`,
non-JSON, and a config with zero mappings.

`58b6776` makes the export two files: the JSON and a PNG. `buildConfigScreenshot()`
draws the current video frame onto a fresh 2D canvas at the video's own pixel
size, then for each mapping draws a rounded label at normalised position with
the scale `Math.max(1, w / 1280)`:

```ts
ctx.beginPath();
if (typeof ctx.roundRect === "function") {
  ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, bh / 2);
} else {
  ctx.rect(x - bw / 2, y - bh / 2, bw, bh);   // older Safari
}
ctx.fillStyle = "rgba(20, 120, 255, 0.55)";
ctx.fill();
```

Both downloads are triggered from the same click. `drawImage` is wrapped in a
try/catch because a tainted or not-yet-decoded video would otherwise abort the
export; the file still comes out on a black background. Browsers may ask the
user to allow multiple downloads the first time.

## One dialog instead of a menu tree: `245914c` through `5531af8`

The UI is where the day's commits are densest, and also where the design moved
twice. First: a floating button (`.tk-mapping-ball`, default position
`{ x: 0.04, y: 0.62 }` normalised, draggable inside the picture). Then
`b89cca8` made the button open a category menu with submenus; `b1ffe55` turned
that into a two-column panel; `5531af8` merged it into one dialog. The shipped
state is the third attempt and it replaced both earlier ones:

- `panelSection` is a single union — `null | "display" | "sound" | "phone" |
  "gamepad" | "keymouse"` — and the ball hides whenever it is non-null.
- The panel is rendered inside the stage element, absolutely positioned at
  `left = contentRect.left + max(0, (w - panelW) / 2)`, sized
  `min(max(380, contentRect.width * 0.9), 880) × min(max(240,
  contentRect.height * 0.86), 520)`. Keeping it inside the video rect is what
  makes it land correctly in fullscreen, where the toolbar is not there.
- The header is a drag handle (`onPanelDragStart`, reusing `dragWithinVideo`);
  the body scrolls when the panel is short.
- `.tk-ball-nav` lists Display / Sound / Phone control / Gamepad /
  Keyboard-mouse, a divider, then a red **Stop** at the bottom. Default
  selection is `display`; header title follows the category; the close button
  and Done set `panelSection` back to `null`.

`panelSection` doubles as the state the older toolbar "settings" buttons set,
so `setPanelSection("keymouse")` from the toolbar and pressing the ball open
the same dialog. `d0f8bd7` defined the four modes that lead into it: keyboard
+mouse passthrough, keyboard+mouse mapping, gamepad passthrough, gamepad
mapping. Per device, mapping and passthrough are mutually exclusive; across
devices they are not, and `04bcffe` made that explicit with two independent
checkboxes (`keyMapOn`, `padMapOn`) at the top of their panes. Turning a
passthrough off no longer clears the matching mapping mode, only turning it on
does.

`04bcffe` also fixed the trap this creates: an armed key capture
(`keyMapCapturing`) silently pauses injection, so pressing Add and then
closing the dialog left every key dead and no ring lit. Capture is now cleared
whenever `panelSection` changes and whenever a mapping or passthrough is turned
off, and mouse-look pauses on capture like the keymap does. `c06e5e1` added the
ring feedback that makes the difference visible: every input source calls
`onKeyTouch` on press and release and a glowing ring with the label appears at
the marker, stacking for simultaneous presses.

## The other half of the day: resolution before mapping

The first four commits of 27 December were still the resolution picker, a
different feature from a different morning: `daa9e84` (tiers 540p–2160p, then
an aspect ratio or custom width × height, with the phone's own size shown as a
reference), `5fba557` (apply the override in the panel's natural orientation,
because a landscape-shaped override on a portrait-natural phone flips which
way the whole UI lays out), `5b9879f` (crash recovery offers both the recorded
previous state and `wm size reset`; ratio first, tier second) and `4f2274e`
(all of it moved into a size dialog with follow-phone and follow-monitor
presets, `window.screen` × `devicePixelRatio`). Those are in the display
category of the new dialog: the compact summary button opens `panelSection =
"display"` like every other category.

## Monday sweep: Direct Sockets still hasn't moved

The weekly check ran this morning. ChromeStatus feature
`6398297361088512` still reads *Enabled by default*, desktop milestone 131,
last updated 14 January 2025; there is no public origin trial, and the status
explanation still says "available only in Isolated Web Apps on desktop
platforms". The Chrome 160/161 train moved (stable cut for 160 in December, 161
in beta) but neither release note mentions Direct Sockets or
`openTCPSocket`. Nothing to change in webadb.online, which removed its TCP
transport on 17 December (`242e991`) precisely because this answer has been
stable for a year.

## What this means for webadb.online

Yesterday's game mirror could mirror a virtual display and forward a
controller. Yesterday's version of "forward a controller" was a keyboard-level
translation: every button became an Android key code. That works for menus and
mobile games that accept keys, and it does nothing for the large category of
games that only read touches. `0e6d246` onward is the conversion of that
pipeline: a key is now a finger at a coordinate, a controller button is a
finger at a coordinate, a mouse delta is a finger swiping, and a mouse button
is a finger at a coordinate. The interesting engineering is all in identity and
geometry — pointer ids per mapping, combos claiming their constituent keys, the
letterbox correction that makes the coordinates true in fullscreen, the stale
pointer left behind by pointer lock. None of those can be caught by a browser
test on a laptop; they appear as "the click lands on the wrong button" or "the
game doesn't turn" on a phone, which is exactly the reporting loop the FAQ and
the on-screen rings exist for. The two things worth watching next are the
mouse-look swipe thresholds on real shooters and whether the default left-hand
block matches what people actually play; both are adjustment problems, not
architecture problems.
