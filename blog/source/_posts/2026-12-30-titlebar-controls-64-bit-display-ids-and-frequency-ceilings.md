---
title: Titlebar controls, 64-bit display ids, and frequency ceilings
date: 2026-12-30 01:45:00 UTC
tags:
  - workspace
  - screencast
  - system-monitor
  - app-manager
  - android
---

Sixteen commits landed on 29 December, between 11:10 and 20:08 (+0800),
and they fall into five groups: the screencast panel's controls moved
into the window titlebar; screenshot capture learned that `0` is not a
display id; the System Monitor grew CPU and DRAM frequency ceilings plus
DRAM bandwidth and NPU clocks; the App Manager started reading labels and
icons from an on-device `app_process` helper; and minimized windows
stopped unmounting. Upstream `ya-webadb` is still quiet since `eac234f`
on 26 December, and today is Wednesday, so the weekly Direct Sockets
check was skipped.

## A titlebar action slot for any panel

Maximized windows already hide their own titlebar and mirror the
traffic-light controls into the global topbar. What they could not do was
carry the *panel's* own toolbar up there with them. `c2de32f` adds that
missing piece: a small React context in `lib/window-chrome.tsx` that
hands each panel its `{ windowId, focused, maximized }`, and two empty
slots that `DesktopWindow` and `TopBar` render unconditionally:

```tsx
// components/Workspace.tsx — inside the window titlebar
<div
  className="window-titlebar-actions"
  id={`window-titlebar-actions-${win.id}`}
/>

// components/TopBar.tsx — right cluster, before the window controls
<div className="topbar-window-actions" id="topbar-window-actions-slot" />
```

A panel picks its target slot, then portals its toolbar into it:

```tsx
const chrome = useWindowChrome();
const [titlebarTarget, setTitlebarTarget] = useState<HTMLElement | null>(null);

useEffect(() => {
  if (!chrome) { setTitlebarTarget(null); return; }
  const id = chrome.maximized && chrome.focused
    ? "topbar-window-actions-slot"
    : `window-titlebar-actions-${chrome.windowId}`;
  setTitlebarTarget(document.getElementById(id));
}, [chrome, chrome?.windowId, chrome?.focused, chrome?.maximized]);

// ...
titlebarTarget ? createPortal(titlebarMount, titlebarTarget) : inlineToolbar
```

The `id` lookup is a `getElementById` rather than a ref because the slot
lives in a sibling component tree; the `focused` flag is what makes the
maximized-then-unfocused case fall back to the hidden titlebar slot
instead of keeping stale actions in the topbar. Nothing in `TopBar`
knows what the buttons *are* — the slot is empty unless the focused,
maximized window's panel portals into it.

### Measure, don't guess

The interesting part is the overflow rule. When the measured toolbar is
wider than the slot it is being portalled into, the panel swaps to a
primary action plus a `⋯` button whose drawer holds the rest. The
measurement uses a hidden copy of the *full* toolbar rendered with
`width: max-content`, compared against the mount's `clientWidth`:

```tsx
useLayoutEffect(() => {
  const mount = titlebarMountRef.current;
  const measure = toolbarMeasureRef.current;
  if (!mount || !measure) return;
  const inner = measure.firstElementChild as HTMLElement | null;
  const update = () => {
    const available = mount.clientWidth;
    const needed = inner ? inner.scrollWidth : measure.scrollWidth;
    setCompactToolbar(needed > available + 1);
  };
  update();
  const ro = new ResizeObserver(update);
  ro.observe(mount);
  if (inner) ro.observe(inner);
  return () => ro.disconnect();
}, [status, activeMode, logs.length, ...]);
```

Two details matter. First, `useLayoutEffect` rather than `useEffect`:
measuring after paint makes the toolbar visibly collapse on the next
frame. Second, the ResizeObserver watches both the mount (whose width
changes when the window is resized or when the phone rotates and the
primary button's label grows) and the measure copy's child, so a label
that goes from "Start" to "Stop" re-triggers the decision without the
panel having to invent a dependency list of its own. The dependency list
above it is the escape hatch: any state that changes a child's *text*
but not its box still forces a re-measure.

## The drawer that locks, drags, and stays visible

The overflow drawer grew a lock button (`12d79e0`). Unlocked, it behaves
like a menu: a full-viewport `.screencast-drawer-backdrop` catches the
outside click, `Escape` closes, and any button press closes. Locked, the
backdrop is *not rendered at all*, `Escape` is ignored, the header becomes
a drag handle, and the position is clamped inside the viewport on every
move and on window resize:

```ts
const nextLeft = Math.max(8, Math.min(drag.left + ev.clientX - drag.startX,
                                     window.innerWidth - width - 8));
const nextTop  = Math.max(8, Math.min(drag.top  + ev.clientY - drag.startY,
                                     window.innerHeight - Math.min(height, 48) - 8));
```

The `Math.min(height, 48)` in the vertical clamp is deliberate: a tall
drawer is allowed to hang off the bottom edge, but the header row always
stays on screen so it can be dragged back up. The header calls
`setPointerCapture` on pointerdown, but the `pointermove`/`pointerup`
listeners go on `window` and filter on `pointerId`; a listener bound to
the header element would be lost the moment the drawer re-renders and the
header is replaced.

Two follow-up fixes within the hour are the interesting ones.

`061182f` — *raise drawer above its backdrop so three-dot menu is
visible*. The drawer had no `z-index` at all; the backdrop was
`position: fixed; inset: 0; z-index: 9500`. The drawer opened *behind*
its own backdrop and was therefore invisible until the user clicked
somewhere and closed it. The fix adds `z-index: 9501` to
`.screencast-drawer`. This is the same family as the stacking-context
traps earlier in this project: a portal to `body` is not automatically on
top of body's other children.

`a0da377` — *keep drawer open when locking it*. The unlocked drawer
closes on any button click inside it:

```ts
onClick={(e) => {
  if (!drawerPinned && (e.target as HTMLElement).closest("button")) {
    setDrawerOpen(false);
  }
}}
```

Clicking the lock button therefore pinned the drawer and immediately
closed it — the action was its own dismissal. The fix computes the
button first and skips the close when it carries the
`screencast-drawer-lock` class. Lock is now an exception to the
close-on-button rule rather than a button that opts out from inside.

Theme-aware colours for the titlebar mount and the drawer landed earlier
in `23a5774`: the screencast toolbar used to be hard-coded dark because
it lived in a dark panel. In the titlebar it inherits `--text`,
`--border` and `--bg-elev` like the rest of the chrome.

## `screencap -d 0` and the physical display id

The screenshot panel had been capturing with `screencap -d 0 -p`, falling
back to bare `screencap -p` only when the ROM's screencap rejected `-d`.
On modern Android that fails with `display 0 is not valid`: `0` is a
*logical* display id, while `-d` wants SurfaceFlinger's 64-bit *physical*
display id, a number like `4630946869003672977`. Three commits
(`18facfc`, `ccacf52`, `e7e2909`) replace the guess with a lookup.

```ts
const found: { id: string; hwc: number }[] = [];
for (const line of out.split("\n")) {
  const m =
    line.match(/Display\s+(0x[0-9a-f]+|\d+)\s*\(HWC display\s+(\d+)\)/i) ??
    line.match(/Display\s+(0x[0-9a-f]+|\d+)/i);
  if (!m) continue;
  const raw = m[1];
  const id = /^0x/i.test(raw) ? BigInt(raw).toString() : raw;   // hex → decimal
  ...
}
found.sort((a, b) => a.hwc - b.hwc);
```

The authority is `dumpsys SurfaceFlinger --display-id`, which lists each
display with its HWC number; HWC display 0 is the built-in primary
screen, so sorting by HWC and taking the first gives the right `-d`
argument for a foldable with an external screen attached. `BigInt`
because a physical display id does not fit in a JS number — the regex
above deliberately accepts `0x` hex, which older SurfaceFlinger builds
print.

If that command fails or times out, `e7e2909` adds a second source:
`dumpsys display` prints `uniqueId="local:<id>"` on each
`DisplayDeviceInfo` entry. The parser walks the matches and looks at the
~240 characters *before* each match for the string `DisplayDeviceInfo{"Built-in Screen"`, preferring that entry and falling back to any other:

```ts
for (const m of out.matchAll(/uniqueId="local:(\d+)"/g)) {
  const before = out.slice(Math.max(0, (m.index ?? 0) - 240), m.index);
  if (/DisplayDeviceInfo\{"Built-in Screen"/.test(before)) { /* built-in list */ }
  else { /* other displays */ }
}
```

The timeout went from 6 s to 15 s on both paths — a slow `dumpsys
SurfaceFlinger` used to be mistaken for "no displays" and the capture then
raced a fallback that also failed. The capture loop itself is now a list
of candidate command lines (`-d <found>`, then `-d 0`, then bare
`screencap -p`), each tried in order, plus the separate capture bug fixed
in `ae9f8bd` where the PNG goes to a temp file, is pulled with a timeout,
and is removed afterwards rather than read from stdout in one piece.

## Frequency ceilings: per core and for the memory bus

669 lines in three commits (`ebb2630`, `a6ec36b`, `4f9a087`) add a
ceiling dialog to the System Monitor. It reads, per CPU core:

```sh
for d in /sys/devices/system/cpu/cpu*/cpufreq; do
  [ -d "$d" ] || continue;
  c=${d%/cpufreq}; c=${c##*/cpu};
  cur=$(cat $d/scaling_cur_freq 2>/dev/null || cat $d/cpuinfo_cur_freq 2>/dev/null);
  max=$(cat $d/cpuinfo_max_freq 2>/dev/null);
  cap=$(cat $d/scaling_max_freq 2>/dev/null);
  min=$(cat $d/scaling_min_freq 2>/dev/null);
  hwmin=$(cat $d/cpuinfo_min_freq 2>/dev/null);
  avail=$(cat $d/scaling_available_frequencies 2>/dev/null \
       || cat $d/scaling_available_freqs 2>/dev/null);
  [ -z "$avail" ] && avail=$(awk '{print $1}' $d/stats/time_in_state 2>/dev/null | tr '\n' ' ');
  if [ -n "$cap" ] && [ -n "$max" ]; then echo "F $c $cur $max $cap $min $hwmin $avail"; fi;
done; exit 0
```

and echoes back a single tagged line per core, which
`parseCpuFreqLimits` turns into `{ core, curKhz, maxKhz, capKhz, minKhz,
hwMinKhz, availableKhz }`. Two fallbacks are worth noting: `scaling_cur_freq`
can be missing on kernels that only expose `cpuinfo_cur_freq`, and the
available-frequency table can be missing entirely, in which case the first
column of `stats/time_in_state` is the list of frequencies the core has
actually visited. The parser unions that table with `max` and `cap` (a
capped core's `scaling_max_freq` may not appear in
`scaling_available_frequencies`), dedupes, and sorts.

Writing is where the commit message earns its keep. There are three
operations: **Max limit** writes `scaling_max_freq` alone, leaving the
governor free to scale below the ceiling; **Pin** writes both
`scaling_min_freq` and `scaling_max_freq` to the target so the governor
cannot move at all; **Unlock** restores `cpuinfo_max_freq` and
`cpuinfo_min_freq`. Each one is follow-up-verified, because the kernel
silently clamps out-of-range writes:

```ts
const got = await this.readCpuMinMax(core);
if (got.max !== target) {
  throw new Error(`Kernel kept scaling_max_freq at ${got.max} kHz instead of ${target} kHz`);
}
```

Pin has an ordering problem that the first version got wrong: on many
governors `scaling_min_freq` may not exceed the current
`scaling_max_freq`, and `scaling_max_freq` may not go below
`scaling_min_freq`. Writing one of the two always fails depending on
which direction you are moving. The fix reads the current floor and
chooses the order:

```sh
d=$1; t=$2; mn=$(cat $d/scaling_min_freq 2>/dev/null);
if [ -n "$mn" ] && [ "$t" -lt "$mn" ]; then
  echo "$t" > $d/scaling_min_freq; echo "$t" > $d/scaling_max_freq;
else
  echo "$t" > $d/scaling_max_freq; echo "$t" > $d/scaling_min_freq;
fi
```

Max limit also clears any pin: it first writes `cpuinfo_min_freq` to
`scaling_min_freq` if that value is at or below the target, so switching
from a pin at 1.2 GHz to a 1.8 GHz ceiling does not leave the floor stuck
at 1.2 GHz. Unlock is the reverse order of pin: hardware max first, then
hardware min, and then compares both against `cpuinfo_*` before reporting
success.

The DRAM bus (`4f9a087`) follows the same shape against
`/sys/class/devfreq/*` nodes whose name contains `ddr`, `dram`, `dmc`,
`bimc`, `mif`, `mem` or `m4m`, with `gpu`/`npu` excluded and the match
done on a lowercased name (the first version matched both cases with
alternation, which missed mixed-case names like `DdrBW`). The path comes
back from the device, so before any write it goes through:

```ts
private assertDramPath(path: string): string {
  if (!/^\/sys\/[A-Za-z0-9_.,:\/-]+$/.test(path)) {
    throw new Error(`Refusing to touch non-sysfs DRAM path: ${path}`);
  }
  return path;
}
```

That is not a substitute for shell escaping — paths are still passed
through `escapeArg` — but it stops a malformed name from turning one
`echo` into two commands.

### Bandwidth and NPU, with scoring instead of a hard-coded node

`ef6b64e` adds two read-only metrics. DRAM bandwidth comes from devfreq
nodes whose name contains `bw` or `bandwidth`, skipping GPU ones, and
reads `cur_freq` as **kBps** (bandwidth-governor devfreq nodes use
kBps, not Hz — a detail easy to get wrong when every other devfreq node
is Hz). NPU clock and utilisation come from nodes matching `npu`, `apu`,
`mdla`, `nsp`, `cdsp` or `dsp`, reading `cur_freq` in Hz and `load` when
present.

A phone publishes several nodes that match, so both parsers *score*
rather than take the first:

```ts
const score = (n: string): number => {
  const s = n.toLowerCase();
  if (/ddr|dram/.test(s) && !/llcc/.test(s)) return 3;
  if (/ddr|dram/.test(s)) return 2;
  return 1;
};
rows.sort((a, b) => score(b.name) - score(a.name));
return rows[0];
```

On Qualcomm the `cpu-llcc-ddr-bw` node is a system-cache-coupled vote,
not the memory controller's own clock, hence the `llcc` demotion. `load`
is `number | null`: many NPU drivers publish a clock and no utilisation
counter, and the panel has to render a frequency without inventing a 0 %.

## An AppIndex dex that runs on the phone

Labels and launcher icons were the last things in the App Manager that
still required reading APKs: `aapt2 dump badging` for labels (absent on
many devices) and `unzip -p` for the icon (which only finds raster
entries, so any adaptive-icon APK comes back with its XML and no PNG).
`cb8c555` adds `tools/app-index/AppIndex.java`, compiled to a 6.4 KB dex
that is served from `public/app-index/webadb-appindex-v1.dex` and pushed
once per connection to `/data/local/tmp/webadb-appindex-v1.dex`.

It runs as the shell user with `app_process`:

```sh
CLASSPATH=/data/local/tmp/webadb-appindex-v1.dex \
  app_process / com.webadb.AppIndex meta
```

The trick that makes PackageManager answer is a synthetic `com.android.shell`
context. `AppIndex` constructs an `ActivityThread` by reflection, sets
`mSystemThread`, fills in an `AppBindData` whose `appInfo.packageName` is
`com.android.shell` (the Android 11+ shape, adapted from scrcpy's
`Workarounds`), then wraps the system context in a `ContextWrapper`
that overrides `getPackageName()` and `getOpPackageName()`. A
`PackageManager` obtained from that context returns the same things the
Settings app shows: localized application label, `versionName`,
`getLongVersionCode()`, `minSdkVersion`, `targetSdkVersion`, the
`FLAG_DEBUGGABLE` bit — and, for `icon <pkg>`, the launcher drawable
including adaptive icons, rasterised at 96×96 into a PNG and base64'd.

The wire format is a tab-separated line per package with base64 for every
field that can be non-ASCII:

```txt
M\t<base64 pkg>\t<base64 label>\t<base64 versionName>\t<versionCode>\t<minSdk>\t<targetSdk>\t<debuggable 0|1>
```

Base64 rather than percent-escaping because the output crosses `adb
shell` and a tab/newline-delimited stream: a label that contains `\t` or
a newline would otherwise split its own record. On the JS side
`getInstalledAppMeta()` runs one `meta` call and returns
`Record<packageName, PackageMeta>`; any failure returns `{}` so the
existing aapt2 path still runs as the fallback, and `getPackageIconFromAppIndex`
returns `null` for the same reason. `AppManagerPanel` changed only where
it matters: the row load is now `Promise.all([listInstalledPackages(),
getInstalledAppMeta()])`, the icon effect tries the helper first and falls
back to `unzip` extraction, and the icon cache key became
`` `${packageName}|${apkPath}` `` — the old promise cache was keyed on
the APK path alone, which was fine until two packages shared one APK
(common for `.overlay` and split-install families).

## Minimized windows stay mounted

`0f5d727` is nine lines in `Workspace.tsx` with the largest behavioural
change of the day. `DesktopWindow` started with:

```tsx
if (def.requiresSession !== false && !session) return null;
if (win.minimized) return null;
```

Minimizing a window unmounted its panel, which killed the shell PTY, the
screencast stream and the logcat capture — the session you got back
after restoring the window was a new one, or in the screencast's case no
session at all. The removed line was the whole fix, plus:

```tsx
if (win.minimized) {
  style.visibility = "hidden";
  style.pointerEvents = "none";
}
```

`visibility: hidden` rather than `display: none` is the load-bearing
choice: `display: none` gives the box zero measured size, and the
screencast's `<video>`/canvas and the System Monitor's charts have
ResizeObservers that then fire a collapse to zero and, on restore, a
resize to the full window — which is how a decoder ends up renegotiating
mid-stream. Visibility keeps the geometry, costs a paint skip, and leaves
the dock-restore path with nothing to do but flip the flag.

## What this means for webadb.online

Three of these are corrections to assumptions that held on the AOSP
emulator and broke on real phones: a logical display id is not a
screencap argument, a devfreq name is not the same in `DdrBW` and `ddr`,
and `PackageManager` is not off-limits to a shell process if you give it
a context that names itself `com.android.shell`. The pattern all three
share is the one now recorded alongside the frequency and app-index
references: enumerate what the device publishes, pick the best-scored
source, verify the write by reading it back, and keep the older path as a
fallback that the caller can detect. `cb8c555` is on `main` and deployed;
the build hash in the sidebar reports the new commit.
