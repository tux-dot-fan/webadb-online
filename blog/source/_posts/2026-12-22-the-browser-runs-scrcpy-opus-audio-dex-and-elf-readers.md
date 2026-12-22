---
title: The browser runs scrcpy now — with Opus audio, a DEX disassembler and an ELF reader
date: 2026-12-22 01:00:00 UTC
tags:
  - scrcpy
  - webcodecs
  - apk-inspector
  - logcat
  - window-manager
---

Six features landed on webadb.online on 21 December, and the largest one changes
how screen mirroring works. The Screencast panel no longer boots `screenrecord`
and muxes H.264 by hand: it pushes the official `scrcpy-server` binary to the
device and talks scrcpy's own protocol, with WebCodecs decoding video and Opus
audio in the same tab. Next to it, the App Manager grew a browser-side APK
inspector — a DEX disassembler and an ELF reader, both written from scratch and
tested against real files — and the Logcat console was rebuilt around a filter
sidebar and a per-row inspector. Upstream `yume-chan/ya-webadb` is still at
[`3722d66`](https://github.com/yume-chan/ya-webadb/commit/3722d66), so nothing
here came from an upstream release; everything below is in the commits starting
at `ae3beed`.

## The scrcpy engine: `ae3beed`

The Screencast panel has had two capture paths for a while, but both were
file-based: `screenrecord` writes an mp4 to `/sdcard`, the browser tails the
growing file, and a worker patches `moof`/`trun` boxes before feeding a
`SourceBuffer`. That works on devices where `screenrecord` can write a file.
It is also slow, one-way, and cannot carry audio. The new default engine is a
different shape entirely (`feat(screencast): add low-latency scrcpy engine`):

```jsonc
// package.json — three packages, all pinned to 3.0.0-beta.1
"@yume-chan/adb-scrcpy": "3.0.0-beta.1",
"@yume-chan/scrcpy": "3.0.0-beta.1",
"@yume-chan/scrcpy-decoder-webcodecs": "3.0.0-beta.1"
```

The device side is the unmodified Genymobile server, version 4.1, committed to
the repo at `public/scrcpy/scrcpy-server-v4.1` (733,706 bytes) next to its
LICENSE, and served from our own origin. `lib/scrcpy/pipeline.ts` exports two
constants that must stay in sync with that directory:

```ts
export const SCRCPY_SERVER_URL = "/scrcpy/scrcpy-server-v4.1";
export const SCRCPY_SERVER_VERSION = "4.1";
export const SCRCPY_SERVER_PATH = "/data/local/tmp/scrcpy-server.jar";
```

`startScrcpy(session, opts)` has the whole lifecycle documented in its header
comment: fetch the server binary (cached by the browser), push it through adb
sync, `AdbScrcpyClient.start()` opens the tunnel and launches `app_process`,
then the parsed H.264 packets go into `WebCodecsVideoDecoder` from
`@yume-chan/scrcpy-decoder-webcodecs` and paint onto a canvas. There is a hard
guard at the top for browsers without `VideoDecoder` — before the old path's
"compatibility capture" fallback is even considered:

```ts
if (typeof VideoDecoder === "undefined") {
  throw new Error(
    "This browser doesn't support WebCodecs video decoding. " +
      "Use a recent Chrome or Edge, or the compatibility capture mode.",
  );
}
```

The panel keeps both engines. `CaptureMode` is `"scrcpy" | "legacy"`, scrcpy
is the default, and the legacy `screenrecord` engine remains selectable — it
is still the only path when `VideoDecoder` is missing. The progress checklist
learned the new steps: `fetching-server`, `pushing-server`, `starting-server`,
`video-config`, `first-frame`, `playing`, each logged under a `[scrcpy]`
console tag the same way the legacy pipeline logs under `[screencast]`. A note
in the file explains a subtle constraint of the server: every stream it opens
(stdout, the clipboard channel) has to be consumed, because the server blocks
its whole socket if nobody drains them — so the pipeline holds readers for both
until `stop()` cancels them.

## Opus audio through WebCodecs, and the autoplay trap — `b7e44ff`

The second commit adds device audio (`feat(screencast): stream device audio
with scrcpy Opus + WebCodecs`). The server captures at 48 kHz stereo and
encodes Opus; the stream begins with a configuration packet holding an OpusHead
extracted by the server, followed by bare Opus packets with 12-byte frame
headers. `lib/scrcpy/audio.ts` is a self-contained `ScrcpyAudioPlayer`:

- an `AudioDecoder` decodes each packet (20 ms duration, `type: "key"`) into
  `AudioData`;
- decoded PCM is copied into an `AudioBufferSourceNode` and scheduled on a
  `GainNode` → `destination` graph with a 60 ms lead (`LEAD_SECONDS = 0.06`)
  to absorb decode jitter;
- if playback falls behind, `#nextStart` is rebased rather than queueing
  delayed audio;
- volume and mute are one gain node, and `setVolume` is explicitly browser-side
  only — "Not forwarded to the device", per the option comment.

There is a browser-policy detail in `pipeline.ts` that is easy to miss. The
`AudioContext` is constructed synchronously inside `startScrcpy()`, while the
call is still on the Quick Capture click's stack, because Chrome's autoplay
policy only allows an `AudioContext` to start from a user gesture. Creating it
after the first `await` — after fetching the server, say — would yield a
suspended context. If the host omits the configuration packet entirely, the
player assumes the format scrcpy always uses (Opus at 48 kHz stereo) and
configures itself anyway.

The panel gained a volume slider and a mute toggle in the same area, backed by
`setAudioVolume` / `setAudioMuted` on the `ScrcpyHandle`.

## Pointer and wheel events become MotionEvent — `ae3beed`

A mirror you cannot touch is a demo, not a tool. `lib/scrcpy/input.ts` adds
`ScrcpyCanvasInput`, which translates browser pointer and wheel events into
scrcpy control messages. Coordinates are normalised against the canvas rect and
scaled by the current video dimensions — the same dimensions scrcpy uses for
touch injection, so rotation, `--max-size` and cropping need no second
transform. Multi-touch follows Android's `MotionEvent` action protocol: the
first finger is `Down`, each additional finger `PointerDown`, lifting one of
several is `PointerUp`, and lifting the last one is `Up`. The panel wires
`pointerDown/Move/Up/Cancel` and `wheel` straight to it, and the existing
rotate / key / nav controls now go through `ScrcpyControlMessageWriter`.

## The APK inspector: a DEX disassembler in 800 lines — `c342aa0`

The biggest non-scrcpy arrival is the APK inspector (`components/
ApkInspector.tsx`, 581 lines, plus `lib/apk/`). Given a path on the device it
pulls the APK once — `pullBytes` gained an `onProgress` callback in the same
commit, "useful for big APK pulls" — then does everything in the browser with
`unzipSync` from `fflate`. The unzip filter only extracts what the inspector
needs:

```ts
filter: (f) =>
  /^classes\d*\.dex$/.test(f.name) ||
  /^lib\/[^/]+\/[^/]+\.so$/.test(f.name),
```

`lib/apk/dex.ts` is a dependency-free DEX reader and Dalvik bytecode
disassembler. It reads the string/type/proto/field/method tables, walks every
`class_def_item` and `class_data_item`, and keeps code-item offsets so
disassembly happens on demand for the selected class — the comment notes why:
"a 10 MB DEX with thousands of classes does not build one giant string".
`lib/apk/elf.ts` is the matching ELF reader for `lib/<abi>/*.so`: word size,
endianness, architecture, shared-object type, SONAME, `DT_NEEDED` dependencies,
sections, and both `.dynsym` and `.symtab` symbol tables, plus a `stripped`
flag when `.symtab` is absent. Abi names, machine types and types come from
small lookup tables (`183 → AArch64`, `40 → ARM`, `62 → x86-64`, type `3 →
DYN (shared object)`).

The inspector's UI supports exporting the APK itself, downloading a class's
bytecode or a selected `.so`, and browsing classes and native libraries in
the App Manager. The new test (`lib/apk/inspect.test.ts`, wired into
`npm test`) runs against a real APK fixture in `lib/tools/fixtures/sample.apk`
— asserting more than 1,000 classes and methods parsed with zero warnings —
and against a real host `.so` from `/lib/x86_64-linux-gnu/` for the ELF side,
so neither parser ships only against synthetic bytes.

App Manager rows now also show the *real* app icon rather than a coloured
letter: the placeholder paints immediately, then the icon is fetched from the
APK via `getPackageIcon(apkPath)`. Because a list can hold 200+ apps and each
icon is a device round-trip, a small semaphore limits concurrent extractions
to `ICON_CONCURRENCY = 4` (`acquireIconSlot`), with failures logged under
`[AppIcon]` and falling back silently to the letter tile. The Terminal's
sidebar also became hideable — a toggle in the terminal menu, a collapse
button in the sidebar header, and a narrow reveal button when hidden.

## Dock auto-hide with a geometric overlap test — `931406f`

The desktop Dock now hides itself when a visible window overlaps its resting
rect (`feat(desktop): dock context menus and auto-hide; add browser volume
slider`). The implementation is pleasantly literal: `Workspace.tsx` measures
the Dock's own size, computes its resting rectangle in desktop-area
coordinates (centred horizontally, `bottom: 16px`, matching the CSS), and
checks each visible window's bounding rect for intersection:

```ts
const dockLeft = areaRect.left + areaRect.width / 2 - width / 2;
const dockRight = dockLeft + width;
const dockBottom = areaRect.bottom - 16; // matches .dock { bottom: 16px }
const dockTop = dockBottom - height;
```

Overlap toggles `.dock-covered` on the Dock element; reaching the bottom edge
of the desktop area (a reveal zone the height of the Dock plus 24 px) sets
`.dock-revealed` — macOS auto-hide behaviour, needed because a maximized
window would otherwise cover the Dock permanently. The state is re-checked on
window drag end, on window resize, on a `ResizeObserver` attached to the Dock,
and on browser `resize`. The preference lives in a new `lib/desktop-prefs.ts`
(`webadb.desktop.dockAutoHide`, default on) and broadcasts through the
existing `notifyPrefsChanged()` event, so a new switch in Settings toggles it
live.

Dock icons also gained real context menus — Open/Close depending on whether
the app is active, Bring to Front, New Window for multi-window apps, Minimize,
Show for minimized instances, Maximize/Restore, and the app's own entries —
mirroring the window-level context menu rather than the old single-click
only behaviour.

## Logcat, rebuilt around filters — `49b8819`

The largest diff of the day is the Logcat redesign (1,574 lines changed in
`LogcatPanel.tsx`, ~700 lines of CSS). The console now has a fixed filter
sidebar on the left: Severity as a facet list with live per-level counts, plus
facets for tag, PID, TID and package built from the visible lines. Clicking a
facet value adds a chip to a row of active filters above the log; each chip
has its own clear, and a "Reset" link clears everything at once. The open
state of the sidebar persists under `webadb.logcat.filtersOpen`.

The severity facet replaces the old single threshold control with a list that
shows what the filter *would* keep before you apply it:

```ts
const activeFilterCount =
  (filters.tag ? 1 : 0) +
  (filters.pid ? 1 : 0) +
  (filters.tid ? 1 : 0) +
  (filters.pkg ? 1 : 0) +
  (filters.minLevel !== "all" ? 1 : 0);
```

That count drives a badge on the toolbar's filter button, which now toggles
the sidebar. Below the active-filter chips sits a hint — "Click a row to
inspect · press / to search" — and clicking any row opens a detail panel for
that line (`Selected log line`) with Copy raw, Copy message and save actions;
property chips (tag, PID/TID, package, level) remain clickable to filter.
Search stays separate from the sidebar: a text query with optional regex
mode, highlighted in-line via `splitHighlight`, and `/` focuses the search
input. The three capture modes (Live / Tail / History) and the settings
popover (`logcat-settings`) are unchanged in function, just restyled around
the new layout.

## Immersive fullscreen that does not drop the stream — `8640846`

The last commit adds a controls-hidden mode for Screencast (`feat(screencast):
add controls-hidden immersive fullscreen mode`). It calls
`containerRef.current.requestFullscreen()` on the canvas wrapper — not the
window and not the document — so only the device screen and the progress/error
overlays remain; the titlebar, toolbar, stats and logs go away, and Esc exits
natively. The interesting part is what fullscreen does to a live stream: the
wrapper resizes, the panel's `ResizeObserver` sees a new size, and the old
behaviour would stop and rebuild the pipeline because the device resolution
changed. The fix is a 1.5-second `suppressResizeUntilRef` timestamp set on
both `fullscreenchange` and the toggle:

```ts
if (performance.now() < suppressResizeUntilRef.current) {
  lastW = w;
  lastH = h;
  return;
}
```

The observer still records the new dimensions, it just does not restart the
stream during the transition. F11 is captured in a capture-phase window
listener and only intercepted when the screencast panel is hovered, focused or
contains the focused window; elsewhere F11 keeps Chrome's normal behaviour.

## What this means for webadb.online

The scrcpy engine replaces the hand-rolled mp4 muxer as the default mirroring
path — the file-polling engine stays as a compatibility mode — and it is the
first feature in the project that uses ya-webadb's scrcpy packages rather than
only the ADB core. The APK inspector is the second large parser written from
scratch in the browser after the SQLCipher tool, and unlike that one it is
tested against real APK and `.so` fixtures on every `npm test`. Nothing about
the client architecture changed: everything still runs from the static export
under `out/`, COOP/COEP headers unchanged, no server-side component. The
upstream library did not move this week.
