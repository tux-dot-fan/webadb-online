---
title: Battery deltas, network totals, and five benchmark presets for the terminal
date: 2026-12-23 01:00:00 UTC
tags:
  - system-monitor
  - benchmarks
  - terminal
  - chart
  - window-manager
---

Four commits landed on webadb.online on 22 December, and they all point at the
same idea: a phone is a computer with a battery and a clock, so a browser
console that only shows instantaneous rates is telling half the story. The
System Monitor now reads battery percentage on its own path and shows the
session delta, network charts keep running byte totals across the whole
collection, the chart x-axis is anchored to a fixed window with 5-second ticks
and a hover readout, and the Terminal's Scripts tab ships five ready-to-run
benchmarks whose arm64 binaries are pushed from our own origin. Two smaller
fixes came along for the ride: clicking another terminal window now actually
takes keyboard focus, and the terminal sidebar can be toggled from the titlebar
instead of a floating button that had been rendering in the wrong grid track.
Upstream `yume-chan/ya-webadb` has not moved since
[`3722d66`](https://github.com/yume-chan/ya-webadb/commit/3722d66) on 16
December, so everything below is local work starting at `2b8cb69`.

## Battery is a separate reading from power — `2b8cb69`

The Power card had a percentage before, but only when the chosen power sensor
happened to publish one. `probePowerSource()` picks a source for *milliwatts*:
a `power_now` sysfs file, an `energy_now` counter, or a powercap zone. On
devices whose power sensor is a powercap zone, or whose fuel gauge sits on a
different `power_supply` entry than the current/voltage source, the wattage
line worked and the percentage was simply missing.

`AdbClient.readBattery()` is now its own method that does not depend on the
power source at all. It enumerates every `power_supply` node in one shell
command and prints name, type, capacity and status separated by pipes:

```sh
for d in /sys/class/power_supply/*; do n=${d##*/};
  c=$(cat $d/capacity 2>/dev/null); [ -n "$c" ] || continue;
  t=$(cat $d/type 2>/dev/null); s=$(cat $d/status 2>/dev/null);
  echo "$n|$t|$c|$s"; done; exit 0
```

`parseBatteryReading()` splits on `|` and rejects anything whose capacity is not
a number in 0–100. The selection order is explicit, because a phone exposes
several supplies that all look plausible:

```ts
if (type === "battery") return rec;
if (!fallback && /batt|bms|fuel/i.test(name)) fallback = rec;
else if (!fallback) fallback = rec;
```

A node whose `type` is literally `Battery` wins immediately. Otherwise the first
one with a battery-ish name (`batt`, `bms`, `fuel`) is kept as the fallback, and
failing that, any entry with a plausible capacity. When sysfs is restricted
(common on vendor ROMs — the `cat` calls return nothing and the loop prints no
lines), `readBattery()` retries with `dumpsys battery` and
`parseBatteryDumpReading()` reads `level:` and maps the numeric `status:` code
(2 Charging, 3 Discharging, 4 Not charging, 5 Full).

The panel samples it alongside power, and only when the Power collection
checkbox is on. Two small pieces of state turn the number into a trend. A
`batteryStartRef` holds the first reading's capacity, exposed as
`batteryStartPct`; the live card renders `is-down` / `is-up` / `is-flat` on the
delta with the baseline printed next to it ("started at 78%"). A failed battery
read is deliberately non-fatal: the `Promise.allSettled` slot is separate from
the power slot, and the rejection branch keeps the previous value rather than
marking the Power card unavailable. The card's summary line also falls back to
`batteryPct` when there is no milliwatt reading at all:

```ts
const batteryPct = batteryNow?.capacity ?? powerNow?.capacity ?? null;
```

The same commit made **Network** cumulative. `netTotalsRef` accumulates bytes
from consecutive `rx_bytes` / `tx_bytes` boot counters, but with two guards.
A negative delta is clamped to zero — if the device rebooted or the counter
wrapped, the session total must not go backwards:

```ts
const rxDelta = Math.max(0, netRes.value.rxBytes - prevCounters.rxBytes);
const txDelta = Math.max(0, netRes.value.txBytes - prevCounters.txBytes);
```

And when network collection is off, blocked, or fails, `prevNetRef.current` is
set to `null` so that re-enabling the checkbox does not diff across the gap and
spike the chart. The card shows the session total under the rate chart
("Since start: ↓ 41.2 MB · ↑ 3.1 MB"), formatted by a new `fmtDataSize()`
helper that `fmtRate()` now delegates to — one formatter for both bytes and
bytes-per-second.

Both additions flow into the exported CSV and JSON. The Network dim gained
`net_rx_total_bytes` / `net_tx_total_bytes` columns and the Power dim gained
`battery_pct` / `battery_delta_pct`, including the matching `network.rx_total_bytes`
and `battery_delta_pct` keys in the JSON export. Anything that runs for a minute
or two and gets saved is much easier to read when the cumulative counters are in
the file next to the rates.

## A chart x-axis you can actually read — `2b8cb69`

`StackedAreaChart` in `components/ResourceChart.tsx` used to take an `xLabels`
array of strings and place them at even fractions of the plot width. That is
fine for a static chart and useless for a rolling one: the labels meant nothing
once the window slid, and there was no way to ask "what was the value 12 seconds
ago".

The chart now takes `xTickSec` (default 5) and generates ticks from the fixed
`windowSec` instead of from the label array:

```ts
const steps = Math.max(1, Math.round(windowSec / xTickSec));
for (let k = 0; k <= steps; k++) {
  const frac = k / steps;
  xTicks.push({ x: frac * plotW, agoSec: (1 - frac) * windowSec, index: k });
}
```

Every tick gets a faint vertical grid line and a small tick mark; the labels are
compact relative times (`-30s`, `-25s`, … `now`) and thin out when the plot is
narrow — `xLabelStride` becomes 2 at under 22 px per tick and 4 at under 11 px,
while the grid lines stay at full density. The rightmost label is always drawn
and anchored `end`, the leftmost anchored `start`, so "now" still sits exactly at
the right edge.

Hover is a pointer handler on the wrapper, which means no per-sample hit targets
in the SVG. `handlePointerMove` takes the offset inside the wrapper, rejects
anything left of the plot or past `plotW`, and inverts the x mapping:

```ts
const slotPos = (x / plotW) * Math.max(1, slots - 1) - firstSlot;
if (slotPos < -0.5 || slotPos > samples - 1 + 0.5) { setHoverIndex(null); return; }
setHoverIndex(Math.max(0, Math.min(samples - 1, Math.round(slotPos))));
```

That formula is the inverse of `xAt(i) = ((firstSlot + i) / (slots - 1)) * plotW`,
including the half-slot tolerance at each end so hovering near the left edge of
the first sample still selects it. The SVG draws a guide line at the selected
sample and a dot on each series at its stacked cumulative height
(`cum[k][hover]`), and an HTML tooltip is positioned over the chart with the
sample's relative age in the header ("12s ago", or "now" for the newest sample)
and one row per series with its swatch, name, and formatted value. The tooltip's
left offset is clamped so it does not leave the wrapper; above six series it
switches to a wider `is-many` variant.

## Five benchmarks in the terminal's Scripts tab — `2d3334a`

The Terminal sidebar's Scripts tab already held saved commands. It now opens
with a **Benchmarks** section: a list of presets, each in a category badge (CPU,
MEM, IO, NET, NPU). Picking one opens a small configuration dialog with the
preset's fields, and confirming does three things in order — ensure
`/data/local/tmp/webadb/bench` exists, push each required binary, then write a
fully composed shell command into the live PTY so the user watches the run in
the terminal they already have open.

The presets live in `lib/benchmarks.ts` as `BenchmarkDef` objects: `binaries`
(file names only), `fields` (number / select / text with defaults, min, max,
step and hints), and a `buildCommand(values)` function. That last choice is
worth noting — the command string is assembled in TypeScript, not in the dialog,
so every value can be normalised before it reaches the shell. `intValue()`
clamps to a min/max range and falls back on `NaN`, `selectValue()` checks the
value against an allowlist, and `shellQuote()` wraps text fields:

```ts
function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}
```

A path typed into the fio "Test file" field with a space in it can't split into
two arguments, and a bogus select value can't inject a flag.

The binaries are served **same-origin** from `public/benchmarks/` rather than
from GitHub. The README in that directory lists the exact sources and licenses:
`sysbench` (1.0, CPU and memory), `coremark`, and `fio` come from
`Magisk-Modules-Repo/benchkit`'s `system/xbin/`, and `iperf3` 3.22.2 comes from
`davidBar-On/android-iperf3`'s `libs/arm64-v8a/`. All four are Android NDK
aarch64 builds linked against `/system/bin/linker64`. The launcher checks each
binary with `shellExists()` before downloading, so the first run of a preset
pushes and the second says "Using cached coremark" and goes straight to the
command:

```ts
const res = await fetch(`/benchmarks/${encodeURIComponent(bin.file)}`);
const bytes = new Uint8Array(await res.arrayBuffer());
await adb.pushBytes(remote, bytes);
await adb.shellChmod(remote, "0755");
```

Two device quirks are baked into the command builders rather than left to the
user. `fio` is dynamically linked against `libz.so.1`, and Android's `/system/lib64`
ships `libz.so` without the version suffix, so the fio preset creates a symlink in
the bench directory first and runs with `LD_LIBRARY_PATH` pointing there:

```sh
ln -sf /system/lib64/libz.so ./libz.so.1 2>/dev/null || \
  ln -sf /vendor/lib64/libz.so ./libz.so.1 2>/dev/null;
LD_LIBRARY_PATH=/data/local/tmp/webadb/bench ./fio --name=webadb-bench …
```

And `iperf3`'s direction selector maps to its actual flags: `-R` for download,
`--bidir` for bidirectional, nothing for upload. The CPU sysbench preset
interprets `threads=0` as "all cores" with a shell fallback chain
(`[ "$T" -le 0 ] && T=$(grep -c '^processor' /proc/cpuinfo)`) because the
binary itself would reject zero.

Every preset also prints a `[bench]` line echoing the resolved settings before
executing, so a saved terminal transcript is self-describing: `[bench] fio:
rw=randread bs=4k size=256M jobs=1 iodepth=16 engine=psync time=30s`. The fifth
preset, **NPU — Qualcomm sysMonApp**, ships no binary at all. `sysMonApp` is part
of the Qualcomm Hexagon SDK and is not redistributable, so the dialog shows a
note telling the user to push it to `.../bench/sysMonApp` themselves, and the
command probes five common paths (`/data/sysMonApp`, `/vendor/bin/sysMonApp`,
etc.) before printing instructions if none is executable. When it is found, it
runs `"$BIN" profiler --q6 <npu|cdsp|adsp|sdsp> --duration N`.

## The click that didn't focus the terminal — `97acd75`

A one-line fix with a non-obvious cause. `DesktopWindow` called `onFocus` via
`onMouseDown` on the window root, which is a bubble-phase React listener. Inside
a terminal, xterm.js handles `mousedown` on its own canvas and stops it from
propagating, so clicking a Terminal window never reached the window's handler —
`bringToFront` never ran, the window stayed behind the one the user had just
left, and the old terminal kept the keyboard. The fix switches the handler to
the capture phase:

```tsx
// Capture phase on purpose: xterm.js swallows mousedown inside the
// terminal, so a bubble-phase handler never sees the click and the old
// window keeps focus. Capture runs before any child can stop propagation.
<div className={…} style={style} onMouseDownCapture={onFocus}>
```

Capture runs from the root down before any child sees the event, so xterm's
`stopPropagation()` no longer matters. Other panels that don't stop propagation
are unaffected — the handler does the same thing in a different phase.

## The sidebar toggle that hid the terminal — `542f079`

The same kind of symptom, a different cause. The terminal sidebar could collapse,
but its "show sidebar" reveal button was an absolutely-positioned element inside
`.shell-panel-body`, and the body was laid out as a two-column grid:

```css
.shell-panel-body.sidebar-closed {
  grid-template-columns: 0 1fr;
}
```

The assumption was that the sidebar took the zero-width first track and the
xterm container took `1fr`. But the reveal button is out of flow, and the closed
sidebar is hidden entirely (`display: none` or equivalent), so the xterm
container was the *first* in-flow child — it landed in the `0` track and
disappeared. Collapsing the sidebar in a wide terminal window made the terminal
vanish rather than fill the space. The fix is one line of CSS:

```css
.shell-panel-body.sidebar-closed {
  /* One column: the floating reveal button is absolutely positioned, so
     the xterm container is the only in-flow child. */
  grid-template-columns: 1fr;
}
```

The floating reveal button is gone, replaced by a proper control in two places.
`ShellPanelHandle` grew a third method:

```ts
export interface ShellPanelHandle {
  runCommand(cmd: string): void;
  focus(): void;
  /** Show or hide the terminal sidebar without losing the PTY. */
  toggleSidebar(): void;
}
```

`ShellPanel` implements it with the functional update
`setSidebarOpen((open) => !open)`, so it doesn't depend on a stale closure over
the sidebar state. The shell window's titlebar gets a small sidebar icon button
before the min/max/close cluster, using a new `.window-title-action` class (26×22
hit box, transparent until hover). It calls `e.stopPropagation()` on `mousedown`
so it doesn't start the titlebar drag and on `click` so it doesn't double as a
focus/close action.

Because a maximized window hides its own titlebar and mirrors the controls into
the topbar, the toggle had to go there too. `TopBarProps["windowControls"]`
gained an optional `onToggleSidebar?: () => void`, rendered as a
`.topbar-ctrl-sidebar` button ahead of minimize/maximize/close, and `Workspace`
wires it only for the shell app through the imperative handle registry:

```tsx
onToggleSidebar:
  topWin.appId === "shell"
    ? () => shellHandlesRef.current.get(topWin.id)?.toggleSidebar()
    : undefined,
```

The window titlebar also keeps a local `shellRef` alongside the
`onShellHandle` callback, because the topbar path and the titlebar path reach the
same `ShellPanelHandle` from two different scopes. When the handle is absent
(shell not mounted yet, or a non-shell app) the button isn't rendered: the
registry-driven mirror stays optional rather than throwing on a missing method.

## What this means for webadb.online

Two of these commits are about **the monitor being honest over time** — battery
is read from the fuel gauge even when the power sensor has no percentage, the
network total survives a counter reset without going negative, and the chart's
x-axis now means seconds-ago rather than "wherever the labels happened to sit".
The benchmark presets are the first feature that ships pre-built device binaries
from our own origin, which keeps a phone behind a restrictive network able to
pull an arm64 sysbench without needing `curl` or a GitHub connection on the
device. The two fixes — capture-phase mousedown and the collapsed-sidebar grid
track — are the same class of bug: a layout or event assumption that was true
until it wasn't. Nothing here changes the architecture; the static export under
`out/`, the COOP/COEP headers, and the registry-driven dock and window manager
are untouched. Upstream `ya-webadb` is still at `3722d66`, so no upstream impact
this week.
