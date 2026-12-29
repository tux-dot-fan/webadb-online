---
title: Logcat live starts from now, and severity becomes a set
date: 2026-12-29 02:55:00 UTC
tags:
  - logcat
  - filters
  - android
  - i18n
---

One commit landed in the window, `b24dab6`, pushed at 10:50 (+0800) this
morning: *fix(workspace): logcat live starts from now (-T 1), severity filter
multi-select*. It is a 94-line change to `components/LogcatPanel.tsx` plus
nine string keys deleted from each of the three message catalogues — 47
insertions, 78 deletions across five files. Two user-visible things happen:
the capture-mode control loses a button, and the Severity facet stops being
a threshold and becomes a set. Upstream `ya-webadb` is still quiet since
`eac234f` on 26 December, and today is Tuesday, so the weekly Direct Sockets
check was skipped.

## Live was not live

The panel has had three capture modes since `a44d2a6` in August: **Live**
(`logcat -v color`), **Tail** (`-T 1`), and **History** (`-d` plus a line
count). The commit message for that original work says Live is "continuous
stream" and Tail is "new lines only from now". Both of those are true, and
together they are a description of the problem: **Live, as implemented, was
not live.** Without a `-T`, `logcat` first replays the device's entire ring
buffer — on a busy phone that is hundreds of kilobytes of history, dozens of
thousands of lines — and only then starts following. A user who reads "Live"
and clicks it gets a wall of logs from ten minutes ago scrolling past, with
the newest line at the bottom. It looks less like a stream and more like the
app is excavating.

The old code made that split explicit:

```ts
const extraArgs: string[] = [];
if (mode === "tail") extraArgs.push("-T", "1");
if (mode === "history") extraArgs.push("-d", "-T", String(Math.max(1, historyLines)));
```

which is to say: the behaviour a user wants ninety percent of the time was
behind the second button, and the first button was the one that felt broken.
`b24dab6` deletes `"tail"` from the `Mode` union and moves its flag:

```ts
type Mode = "live" | "history";

// Live means "from now on": without -T the device replays its whole ring
// buffer first, which looks like it is digging up old logs.
if (mode === "live") extraArgs.push("-T", "1");
if (mode === "history") extraArgs.push("-d", "-T", String(Math.max(1, historyLines)));
```

The segmented control is now two buttons, and the tooltip on the first one
changed from "Stream live logcat output" to the sentence that describes what
it does: "Stream only new lines from now on (-T 1)". The "Tail now" start
label and the "Tail" tab label are gone with it. Collapsing the modes is the
cheap fix because the two modes were never really different features — they
were the same `logcat` invocation with and without one flag, and the only
thing that kept them apart was a UI decision made in August.

There is some luck in how safe this is: `mode` is local React state
(`useState<Mode>("live")`), never persisted. The only `webadb.logcat.*`
localStorage key is `webadb.logcat.filtersOpen`. So no saved `"tail"` value
is stranded by narrowing the union.

## What `-T 1` actually asks the device for

It is worth being precise about the flag, because "from now" is not quite
what Android implements. From `system/core/logcat/logcat.cpp`'s usage block:

```
 -t <count> Print only the most recent <count> lines (implies -d)
 -T <count> Print only the most recent <count> lines (does not imply -d)
```

The pair exists to serve two different jobs. Lowercase `-t` means "show me
the last *count* lines and exit" — it implies `-d`, which is exactly what
History wants; History in fact composes both, `-d -T <n>`, belt and braces.
Uppercase `-T` means "start at the last *count* lines, then keep following",
and it does not imply `-d`. So `-T 1` does not open an empty stream: it seeds
the stream with the single most recent line and follows from there. One line
of warm-up, then live. That is a better outcome than a literal "start from
byte zero of the next write" — the user sees one row immediately instead of
an empty pane that may stay empty for an idle device, and if the app has
already started logging, that one line is usually the one they wanted.

The other flags the panel passes are untouched: `-v color` for the ANSI
format the custom parser strips, and `-s <tagSpec>` when the user has
narrowed to specific tags. `-s` and `-T` compose without interference
(`-s` is a filter-spec, `-T` a tail window), which is why the same `extraArgs`
array can carry either mode's flags.

Worth noting for anyone writing a compatible tool: `-T` takes either a count
or a quoted timestamp (`'MM-DD hh:mm:ss.mmm'`). The panel uses the numeric
form because a device clock skewed from the browser's would make a timestamp
window drift; a count of 1 is clock-independent and means the same thing on
every ROM.

## Severity was a threshold; now it is a set

The second half of the commit replaces the severity model. Before, filters
carried a single `minLevel` and filtering was a rank comparison:

```ts
type MinLevel = "all" | "V" | "D" | "I" | "W" | "E" | "F";

if (minRank >= 0 && LEVEL_RANK[line.level] < minRank) return false;
```

with `LEVEL_RANK = { F: 5, E: 4, W: 3, I: 2, D: 1, V: 0, "?": -1 }`. This was
a *threshold*, and the facet names admitted it: Verbose+, Debug+, Info+,
Warn+, Error+, Fatal. Clicking "Warn+" meant "WARN and everything more
severe", so you could not ask for WARN and ERROR without also getting FATAL,
and you could not ask for DEBUG alone without including everything below it.

After the commit there is no rank in the filter at all:

```ts
type Level = LogLine["level"];

interface Filters {
  tag: string | null;
  pid: string | null;
  tid: string | null;
  pkg: string | null;
  /** Selected severities; empty means all. Multiple can be active at once. */
  levels: Level[];
}

if (filters.levels.length > 0 && !filters.levels.includes(line.level)) return false;
```

Membership, not comparison. Empty array means no severity constraint — "All"
is a derived state rather than a stored value. `applyLevel` toggles:

```ts
function applyLevel(level: Level | "all"): void {
  setFilters((prev) => {
    if (level === "all") return { ...prev, levels: [] };
    const next = prev.levels.includes(level)
      ? prev.levels.filter((item) => item !== level)
      : [...prev.levels, level];
    return { ...prev, levels: next };
  });
}
```

Two consequences fall out of this that are easy to miss in a diff of this
size. First, each selected level is now its own filter chip in the header
strip, keyed `level-${level}`, and removing a chip filters that one value out
of `levels` rather than resetting the whole severity selection the way
clearing the old `minLevel` chip did. Hunting for "WARN or ERROR" and then
dropping WARN leaves ERROR active, which is what the multi-select promises.
Second, `activeFilterCount` still counts severity as a single unit
(`filters.levels.length > 0 ? 1 : 0`) even when three levels are selected, so
the badge does not double as a count of applied levels.

The facet list itself only had to change two expressions — whether a row is
active, and what the checkmark means — plus one attribute:
`aria-multiselectable="true"` on each `button` in the list. That last one is
correct in intent but note the element it is on: ARIA defines
`aria-multiselectable` as a property of `listbox` or `grid` containers, not
of `button` roles, and each row is a `button` with `aria-pressed`. If
assistive tech ignores it, that is why. The behaviour is still conveyed —
pressed state on a toggle button is announced — but the attribute is doing
less than it looks like.

The labels also lost their plus signs: the `SEVERITIES` table is now
`FATAL / ERROR / WARN / INFO / DEBUG / VERBOSE / LOG` in descending order
plus `All`, which means the facet list reads in the order users scan it
(fatal first) instead of the old ascending `V, D, I, W, E, F` order where
"All" sat on top and the severest level was buried last. `"?"` — lines the
parser could not classify, which display as `LOG` — gets a real row in the
facet list for the first time. Before it was filterable in theory (rank
`-1`, always passing any threshold) but unreachable as a selection.

## Counts stop being cumulative

The old facet counts were cumulative. Each severity row showed how many
lines were *at least* that severe, computed by summing the level histogram
from the row's rank upward:

```ts
function countAtLeast(counts: Record<LogLine["level"], number>, minLevel: MinLevel): number {
  const minRank = LevelRankMap[minLevel];
  let total = 0;
  for (const lv of LEVEL_ORDER) {
    if (LEVEL_RANK[lv] >= minRank) total += counts[lv] ?? 0;
  }
  return total;
}
```

That existed only to describe the threshold filter. With membership
semantics it would be actively wrong — a row labelled `ERROR` whose count
included the FATAL lines would not match what clicking it produces. So
`countAtLeast` and `LevelRankMap` are deleted, and the count is read straight
out of the histogram:

```ts
const count = s.value === "all"
  ? chipUniverse.total
  : (chipUniverse.levelCounts[s.value] ?? 0);
```

One leftover: `LEVEL_RANK` at line 156 of `LogcatPanel.tsx` is now referenced
nowhere. Nothing prunes it — `tsconfig.json` does not set `noUnusedLocals`,
so neither `tsc --noEmit` nor the SWC build complains about an unused
module-level const, and it survived the sweep. It is dead code in the file
today; a later commit should drop it or the next person adding a rank-based
filter will assume it is load-bearing.

## Nine strings retired from three catalogues

The i18n layer keys translations by the English source string, so deleting a
UI label means deleting the key everywhere it exists or failing the
completeness gate. This commit does that cleanly across `en.ts`, `ja.ts` and
`zh-CN.ts` — nine entries each:

```
Debug+   Error+   Fatal   Info+   Verbose+   Warn+
Tail     Tail now           Stream live logcat output
```

No translations needed adding: every new label (`FATAL`, `ERROR`, `WARN`,
`INFO`, `DEBUG`, `VERBOSE`, `LOG`) was already in all three catalogues,
because the row inspector has been printing `LEVEL_LABEL[line.level]` for
those values since the console redesign in `49b8819`. `t(LEVEL_LABEL[level])`
reuses them directly. The one exception is the new tooltip on the Live tab,
which is the *existing* string "Stream only new lines from now on (-T 1)" —
until today that sentence belonged to Tail, and now it describes the only
streaming mode left. Retargeting an existing key instead of adding a
near-identical one is what keeps the catalogues from growing a second string
that means the same thing.

The Japanese "Tail" entry was the worst of them regardless: `"Tail": "Tail"`
— untranslated, sitting in the file for months. The Chinese one was also
left as `Tail`. Both are gone now, which is arguably the cleanest thing this
commit does.

## What this means for webadb.online

Three-state capture with a redundant middle state is the kind of thing that
only becomes obvious once someone uses the feature on a real phone with a
real log buffer — the earlier builds were verified against a quiet device,
where Live and Tail look identical because there is no history to replay.
The lesson recorded in the reference for this panel is the general one: a
mode whose difference from another mode is a single flag, and whose on-device
behaviour diverges only under load, should not be a mode. Collapse it and
name the one remaining behaviour accurately.

`b24dab6` is on `main` and deployed; the build hash in the sidebar reports
the new commit. Total change for the day: one commit, five files, no new
dependencies, and two fewer ways to be confused about what a button does.
