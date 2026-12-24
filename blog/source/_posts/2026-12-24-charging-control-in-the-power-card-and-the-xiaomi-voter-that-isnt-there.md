---
title: Charging control in the power card, and the Xiaomi voter that isn't there
date: 2026-12-24 01:00:00 UTC
tags:
  - system-monitor
  - charging
  - sysfs
  - xiaomi
  - root
---

Four commits landed on webadb.online on 23 December and they tell one story in
two halves. The System Monitor's Power card now has a **Charging control**
dialog that probes the device's vendor charging switch, shows what it reads,
and lets a rooted session pause or resume charging so a power measurement
isn't skewed by current going into the battery. Then the Xiaomi follow-ups —
three commits in about forty minutes — walked through the `xm_power`
charge-interface files, discovered that their readback reports a voter name
that has nothing to do with who wrote last, and backed the write path out to
the explicit command the switch actually documents. Upstream
`yume-chan/ya-webadb` is still at
[`3722d66`](https://github.com/yume-chan/ya-webadb/commit/3722d66) from 16
December, so everything below is local work starting at `b6476f7`. Today is
Thursday, so the weekly Chrome Direct Sockets check was skipped.

## Why a charging switch belongs in a power monitor — `b6476f7`

The System Monitor's Power card plots milliwatts from a sysfs power sensor (or
a powercap zone). While a charger is plugged in, that number is not the
device's own draw — the charger's current is on the same rail as the battery,
so the reading is the battery's net power, which at full charge is nearly
zero and at mid-charge is often negative. The honest fix for a measurement
tool is to let the user stop charging, take the reading, and start charging
again. Android exposes no public API for this; a rooted device publishes a
vendor sysfs switch under `/sys/class/power_supply` (or one of a handful of
vendor paths), the filenames differ per OEM, and some are active-low.

`lib/charging-control.ts` starts with `CHARGING_METHODS`, a curated list of 23
switch definitions (`id`, absolute `path`, `label`, `onValue`, `offValue`,
`tags`, optional `note`). The values are not all `1`/`0` — they cover the
plain `battery/charging_enabled` (1 = charging), the reversed
`battery/input_suspend` (0 = charging, 1 = charge input suspended), Samsung's
`store_mode` (stops charging but keeps external power so the battery holds),
the Pixel platform driver
`/sys/devices/platform/soc/soc:google,charger/charge_disable`, the debugfs
fallback `/sys/kernel/debug/google_charger/input_suspend`, the Qualcomm GLINK
`force_charger_suspend`, and MediaTek's
`/proc/mtk_battery_cmd/en_power_path`. Picking a default is a per-device
choice, not a first-match: `PREFERENCE_RULES` is an ordered list of matchers
on `ro.product.manufacturer` / `brand` / `model` / `platform` / `hardware`,
and `pickChargingNode()` returns the first candidate whose id appears in the
matched vendor's order, falling back to a generic order and then to whatever
exists:

```ts
for (const rule of rules) {
  for (const id of rule.order) {
    const hit = byId.get(id);
    if (hit) return hit;
  }
}
```

The probe is two shell invocations run in parallel. One prints the device
identity properties as `PROP|key=value` lines plus `UID|$(id -u)` and
`SU|$(command -v su)`; the other walks the curated paths and prints only the
ones that exist, with a writability flag and current value:

```sh
for p in <escaped curated paths>; do
  if [ -e "$p" ]; then
    v=$(cat "$p" 2>/dev/null);
    w=0; [ -w "$p" ] && w=1;
    echo "NODE|$p|$w|$v";
  fi;
done; exit 0
```

`parseChargingNodes()` splits on `|`, drops any path that is not in the
curated list (the probe can only ever report nodes the list defined), and
computes `enabled: boolean | null` by comparing the trimmed value against the
definition's `onValue` and `offValue` — `null` means "not recognised", which
the dialog renders as "Unknown value" rather than guessing.

Writing goes through `AdbClient.writeChargingNode(node, enable)`, which
refuses any path that doesn't start with `/sys/` or `/proc/`, composes
`echo <value> > <path> && cat <path>` with ya-webadb's `escapeArg` on both
value and path, and returns the readback so the dialog can say
"Charging paused. battery/charging_enabled now reads 0." rather than just
"done". The dialog itself (`components/ChargingControlDialog.tsx`) shows the
chipset family derived from `ro.board.platform` / `ro.hardware` (Snapdragon
platform names like `taro` and `kalama` are matched to "Qualcomm Snapdragon"),
the current uid and `su` path, a radio list of every detected switch with its
value and writability, and the exact command it would run — prefixed with
`su -c '...'` when the session is not already root. The toggle button is
disabled unless uid is 0 and the node is writable, and its title says why.

The power card grew a small button next to the Power heading whose label is
driven by the probe: "Charging control" (🔌) when the state is unknown,
"Pause charging" (⏸) when the selected switch reads as enabled, "Resume
charging" (▶) when it reads as paused. The probe runs once when the Power
block becomes visible so the label is honest before the dialog is ever
opened, and failures are swallowed — charging control is optional and must
never take the power chart down.

## Xiaomi's `xm_power` switches take commands, not booleans — `e3b8792`

On HyperOS devices the usual `/sys/class/power_supply/battery/*` switches
either don't exist or don't stick; the charge interface is a directory of
voter files under `/sys/class/xm_power/charger/charge_interface/`. Two of them
are now in the catalogue:

```ts
{
  id: "xm_power/charge_enable",
  path: "/sys/class/xm_power/charger/charge_interface/charge_enable",
  onValue: "qsc all 1",
  offValue: "qsc all 0",
  tags: ["Xiaomi", "Redmi", "POCO", "Surge MCA"],
}
```

The value to write is a three-token command — `<voter> all <state>` — not a
0 or 1. That broke two assumptions at once. First, the probe's value parser
compared strings exactly (`v === def.onValue`). The node's readback after
writing `qsc all 0` is the shortened form `qsc 0`; the full command never
appears back. `chargingValueMatches()` now compares the final token when the
specification has more than one token, so `qsc 0` matches `qsc all 0` without
loosening the plain 0/1 comparisons:

```ts
const specTokens = spec.trim().split(/\s+/);
if (specTokens.length < 2) return false;
const actualTokens = actual.trim().split(/\s+/);
return actualTokens[actualTokens.length - 1] === specTokens[specTokens.length - 1];
```

Second, the probe was widened to list the whole directory, not just
catalogue paths, because debugging a Xiaomi switch means seeing every voter
the kernel publishes. A third shell call echoes `XM|$name|$writable|$value`
for each regular file under `/sys/class/xm_power/charger/charge_interface`, and
the parsed list appears in the dialog as a collapsed `<details>` block — the
directory name in the summary, one row per voter with value and a Read-only
badge where `[ -w ]` failed. This block is purely informational: nothing in it
is writable through the dialog unless it is also a catalogue entry.

The dialog also learned to quote command values for display. `echoArg()` keeps
simple values (`1`, `0`, `/path`) bare and wraps anything with spaces in
single quotes, so the "Command" card shows `echo 'qsc all 0' > /sys/...` rather
than an ambiguous unquoted string. The actual write path uses `escapeArg` from
`@yume-chan/adb`; the dialog's helper is only for rendering the copyable
command.

One visual bug surfaced here too. The dialog was rendered inline inside the
System Monitor window, whose subtree is its own stacking context; the floating
dock (`z-index: 9999`) painted over it and covered the footer buttons. The
dialog now returns through `createPortal(dialog, document.body)`, so the modal
backdrop really is a sibling of the app shell. This is the same class of
problem as the file manager's context menu — a fixed or high-z element inside
a transformed/positioned window ancestor doesn't compete with body-level
chrome unless it is portaled out.

## The voter readback that lies — `519c0b2` and `2a3dc60`

The first version of `input_suspend` hard-coded the `micharge` voter
(`micharge all 0` to resume, `micharge all 1` to stop), on the theory that
`micharge` is the client name the Android power framework registers with the
MCA. Forty minutes later the voter was changed to `shell` and a helper,
`chargingNodeWriteValue()`, was added whose job was to **reuse whatever voter
the node's current value reported**: if `charge_enable` read `qsc 0`, writing
to it would send `qsc all 1`, releasing the same voter slot instead of
registering a second competing client.

That reasoning was plausible and wrong, and the next commit (`2a3dc60`) says
so in its title — "never reuse the bulk MCA readback as a voter". On at least
one device the node reads back `bulk 0` no matter which client wrote it: the
readback reports the MCA aggregate, not the last writer. A write derived from
that token would send `bulk all 1` and register a voter named `bulk`, which is
not a client any other part of the stack will ever release. The fix was to
delete the token-reuse logic and always write the method's explicit command:

```ts
export function chargingNodeWriteValue(
  def: Pick<ChargingNodeDef, "onValue" | "offValue">,
  enable: boolean,
  _currentValue = "",
): string {
  return enable ? def.onValue : def.offValue;
}
```

The function stayed (the dialog and `writeChargingNode()` call it, and the
`_currentValue` parameter documents why the readback is deliberately unused)
rather than being removed and re-added next time someone has the same idea.
`xm_power/charge_enable` writes `qsc all 1` / `qsc all 0`;
`xm_power/input_suspend` writes `shell all 0` / `shell all 1`. The notes in the
catalogue were trimmed back to what each switch does, without the earlier
speculation about voter reuse.

This is worth recording because it is the opposite of the usual device-probe
instinct. The rest of webadb's device-facing code treats what the device
publishes as the best available truth — enumerate once, pick the best source,
stick with it. Here the published value *looked* like state the write path
could consume, and it wasn't: it is a snapshot of an aggregate, and only the
command the switch's own interface defines is safe to write. The general rule
for MCA-style kernel interfaces: derive writes from the documented command
form, and use the readback only for display and for detecting whether the
switch is currently on or off.

## The rest of the diff

The dialog's i18n strings — 35 new keys — went into `en`, `ja`, and `zh-CN`
in the same commit, including the two parameterised notices
`"Charging paused. {0} now reads {1}."` and
`"Charging resumed. {0} now reads {1}."`, the root explanation
`"Writing this switch needs root. Current uid is {0}. ..."`, and the
readback caveat. The CSS (`app/globals.css`, ~350 lines across the four
commits) uses the project's variables throughout — `--bg`, `--border`,
`--text-dim`, `--accent` — with badge variants `is-ok` / `is-warn` /
`is-paused` so the dialog degrades correctly in the light theme. The new
`.charging-xm` block is a plain `<details>` card with the directory name in
the summary and wrap-safe monospace rows.

## What this means for webadb.online

The Power card now closes the loop on the battery work from the previous day:
battery percentage is read from the fuel gauge independently of the power
sensor, and when the remaining skew is the charger itself, a rooted session
can pause it from the same card, confirm the switch state in the dialog, and
watch the curve settle. The Xiaomi follow-ups are a reminder that vendor
sysfs is an interface with an interface's rules — the `xm_power` nodes accept
a three-token voter command and report back a shortened aggregate, and the
only safe write value is the explicit one. No architecture changed: the
catalogue and parsers are pure functions in `lib/charging-control.ts`, the
device calls are two `AdbClient` methods on the existing client, and the
dialog is portaled to body like the other modals. Upstream `ya-webadb` has
not moved, so no upstream impact this week.
