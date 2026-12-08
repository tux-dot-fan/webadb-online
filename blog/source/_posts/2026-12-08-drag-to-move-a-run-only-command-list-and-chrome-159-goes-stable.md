---
title: "Drag-to-move, a run-only command list, and Chrome 159 going stable"
date: 2026-12-08 01:00:00 UTC
tags:
  - webadb
  - adb
  - webusb
  - chromium
  - file-manager
---

Chrome 159 reaches its stable date today, which means the WebTransport stack this blog has been tracking for three weeks — congestion control, `exportKeyingMaterial()`, prioritised datagram sends, a standardised receive-stream interface — stops being a Beta feature and becomes something an ordinary web page can depend on. Meanwhile webadb.online shipped two changes in the last day that are both about *removing* things from the interface: the file manager gained a way to move entries by dragging them, and the terminal's quick-command list lost everything that wasn't "run this".

## The rules live in a file, not in a component

The file manager could create, delete, rename and open things on the device, but it could not reorganise. A file that belonged in another folder had to be moved over a shell command, one path at a time. [`6a9e438`](https://github.com/tux-dot-fan/webadb-online/commit/6a9e43827e1844db29fea8ebd46e7cca802fa981) fixes that, and the interesting part is not the `mv` — it is where the *decision* to move lives.

It lives in [`lib/file-move.ts`](https://github.com/tux-dot-fan/webadb-online/blob/main/lib/file-move.ts), a module of pure functions that never talks to a device:

```ts
export type MoveRefusal =
  | "already-there"      // the entry already lives in the target directory
  | "into-itself"        // a directory cannot be moved into its own subtree
  | "name-conflict";     // the target already holds an entry with the same name

export function planMove(
  candidates: readonly MoveCandidate[],
  targetDir: string,
  targetNames: readonly string[],
): MovePlan {
  const target = normalizeDir(targetDir);
  for (const c of candidates) {
    if (parentOf(c.path) === target) {
      return { ok: false, refusal: "already-there" };
    }
    if (c.isDirectory && isUnder(c.path, target)) {
      return { ok: false, refusal: "into-itself" };
    }
    if (targetNames.includes(c.name)) {
      return { ok: false, refusal: "name-conflict", conflictName: c.name };
    }
  }
  return { ok: true };
}
```

The `name-conflict` refusal exists because `mv` does not ask. On a device, `mv a.txt dest/` where `dest/a.txt` already exists silently replaces the destination — the kind of data loss that is invisible until it is irreversible. So the destination is listed on the device *before* the move is committed, and a clashing name is refused rather than overwritten.

The `into-itself` refusal has one subtlety worth spelling out, because the naive implementation of it is wrong. "Is the target inside the source?" is not a string-prefix test. `/sdcard/ab` is not below `/sdcard/a`, and a prefix check would say it is:

```ts
export function isUnder(parent: string, child: string): boolean {
  const p = normalizeDir(parent);
  const c = normalizeDir(child);
  if (p === c) return true;
  if (p === "/") return c.startsWith("/");
  return c.startsWith(p + "/");   // the separator is the point
}
```

The trailing separator is what makes `/sdcard/a` a parent of `/sdcard/a/b` but not of `/sdcard/ab`. Get that wrong and the file manager will refuse perfectly legal moves of a folder called `a` next to a folder called `ab`, or — worse — allow a directory to be moved into its own descendant.

The third function is about the pins in the sidebar. A pin is an absolute path, so a directory that changes its path invalidates every pin pointing at it *or into it*. Dropping those pins would lose a bookmark the user still wants; rewriting them keeps the bookmark pointing at the same folder:

```ts
export function remapPins(
  pins: readonly string[],
  oldPath: string,
  newPath: string,
): string[] {
  const from = normalizeDir(oldPath);
  const to = normalizeDir(newPath);
  if (from === "/") return [...pins];
  const out: string[] = [];
  for (const pin of pins) {
    if (pin === from) out.push(to);
    else if (isUnder(from, pin)) out.push(to + pin.slice(from.length));
    else out.push(pin);
  }
  return out;
}
```

Note the `isUnder` reuse: the same separator-aware test that keeps a directory out of its own subtree also keeps a sibling with a shared prefix (`/sdcard/DCIMx`) out of the remapped set. One predicate, two places where a naive `startsWith` would corrupt state.

Because none of this touches a device, all of it is testable without a phone. [`lib/file-move.test.ts`](https://github.com/tux-dot-fan/webadb-online/blob/main/lib/file-move.test.ts) is 111 lines that cover the trailing-slash normalisation, the root-is-its-own-parent case, the shared-prefix sibling, all three refusals, and the three pin-remapping shapes. It is wired into `npm test` alongside the other five suites:

```
"test": "tsx lib/apk-package-name.test.ts && tsx lib/root-mode.test.ts && tsx lib/context-menu-policy.test.ts && tsx lib/code-highlight.test.ts && tsx lib/file-move.test.ts && tsx lib/i18n/i18n.test.ts"
```

That is the ratio we want: the interesting cases (moving a folder into itself, onto a name that is already taken, rewriting the pins after a folder changes its path) are checked directly instead of being discovered on somebody's phone.

## The move runs as `mv`, with the same quoting rules as `rm`

The device side is a new helper in [`lib/adb-client.ts`](https://github.com/tux-dot-fan/webadb-online/blob/main/lib/adb-client.ts), and it deliberately mirrors the existing delete flow rather than inventing its own path handling:

```ts
export async function shellMovePath(
  adb: Adb,
  sourcePath: string,
  destDir: string,
): Promise<void> {
  const src = sourcePath.startsWith("-") ? `./${sourcePath}` : sourcePath;
  const dest = destDir.startsWith("-") ? `./${destDir}` : destDir;
  await runShell(adb, ["mv", escapeArg(src), escapeArg(dest)]);
}
```

Two details in five lines. The source and the destination are quoted with `escapeArg()` and handed over as **two separate arguments** — never as one hand-built command string — so a path with a space survives. And a path that starts with `-` is prefixed with `./`, so `mv` cannot mistake a file called `-rf` for an option. The destination is a *directory*, because `mv src dest` moves `src` into `dest`, which is what a drop onto a folder means; `mv src dest/name` would be a rename, and the caller does not want that.

`runShell` is the shared helper that makes this work over both transports, and the difference between them is worth naming because it is the kind of thing that silently breaks:

```ts
async function runShell(adb: Adb, args: readonly string[]): Promise<void> {
  const shell = adb.subprocess.shellProtocol;
  if (shell && shell.isSupported) {
    // Shell V2 gives us a real exit code and separate stderr.
    const result = await shell.spawn(args).wait().toString();
    if (result.exitCode !== 0) {
      throw new Error(
        (result.stderr || result.stdout || `exit ${result.exitCode}`).trim(),
      );
    }
    return;
  }

  // Legacy fallback: the "none" protocol has no exit code, so the only
  // signal that the command failed is the tool's own error line on the
  // merged output stream ("mv: can't rename …").
  const proc = await adb.subprocess.noneProtocol.spawn(args);
  // ... read the merged stream, then:
  const prefix = `${args[0]}:`;
  const failure = text
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.startsWith(prefix));
  if (failure) throw new Error(failure);
}
```

Shell V2 gives a real exit code and a separate stderr stream, so a failure is a fact. The legacy `none` protocol has no exit code at all, so the only signal available is the tool's own error line on the merged output — which is why the fallback scans for a line starting with `mv:` specifically, using `args[0]` to build the prefix rather than hardcoding `mv`.

Because the move goes through the current session rather than a side channel, it inherits root mode for free. A file that cannot be moved as the `shell` user can be moved as root, with no separate code path.

## A rubber band and a drag were competing for the same press

The file manager already had a rubber-band selection: press on empty space, drag a rectangle, everything it covers is selected. Drag-to-move wanted the same gesture on an entry. For a while the two fought over the same press, and the fix was to give the band somewhere else to start:

```css
/* The item area. No text selection — dragging draws a rectangle, and a
   half-selected file name would look like a mistake.

   The bottom padding is the marquee's start band: a press on an entry
   belongs to the drag-to-move gesture, so the rubber band has to begin
   on empty space — the same rule Finder follows. */
.fm-items {
  user-select: none;
  -webkit-user-select: none;
  padding-bottom: 40px;
}
```

The rest of the separation is in the mouse-down handler, where the marquee's "is this press mine?" check learned a new exclusion:

```ts
if (
  (e.target as HTMLElement).closest(
    "input, button, a, select, textarea, [role='button'], .fm-toolbar, .fm-sel-bar, .fm-drag-source",
  )
) {
  return;
}
```

Every draggable entry carries `.fm-drag-source`, so a press that lands on one is not a marquee press. The band can only begin on empty space, and the 40px of padding under the items gives that empty space somewhere to live.

There is a second, subtler conflict: the click that *ends* a drop. Browsers fire a `click` after a drag completes, and without a guard, finishing a drag onto a folder would immediately open the folder you just moved into. The file manager already had this problem with the marquee and solved it with a timestamp:

```ts
/** Set when a marquee ends, so the click right after it is ignored. */
const marqueeEndRef = useRef(0);
/** Set when a drag ends, so the click right after it is ignored. */
const dragEndRef = useRef(0);

/** True if a drag just ended — the click that follows must be ignored. */
const justDragged = () => Date.now() - dragEndRef.current < 250;
```

Both guards are a 250ms window, and both are checked before the row's `onClick` does anything. The rule is the same one Finder uses: finishing a drag never opens what you dragged.

The drag itself uses the HTML5 drag-and-drop API, with one design decision that matters: the payload travels in the `dataTransfer` rather than in component state.

```ts
const MOVE_MIME = "application/x-webadb-move";

const onEntryDragStart = (e: React.DragEvent, entry: Entry) => {
  // Dragging an entry that is part of a selection drags the whole
  // selection — the rule Finder uses.
  const names =
    selected.has(entry.name) && selected.size > 1 ? [...selected] : [entry.name];
  const items = names
    .filter((n) => n !== "." && n !== "..")
    .map((n) => ({ name: n, isDirectory: /* from the listing */ }));
  if (items.length === 0) {
    e.preventDefault();
    return;
  }
  e.dataTransfer.setData(MOVE_MIME, JSON.stringify({ dir: cwd, items }));
  e.dataTransfer.effectAllowed = "move";
};
```

The custom MIME type is what makes the drop ours: a drag that does not offer `application/x-webadb-move` is some other page's drag, not a move we understand, and the `dragover` handler refuses it. Keeping the payload in the `dataTransfer` rather than in a `useState` matters because a React re-render in the middle of a drag would otherwise leave the drop acting on the wrong entry — the state could be swapped out from under the gesture.

A folder is the only thing that accepts a drop; dropping onto a file does nothing, and the `drop` handler ignores the event rather than reporting a failure the user never asked for. The visual feedback is a single accent tint, and it distinguishes the three drop-target kinds from the state each of them already had:

```css
/* The folder a dragged entry would land in. The accent tint says
   "this one", the inner border says "drop here" without needing a
   second colour. */
.fm-grid-item.fm-drop-target {
  background: color-mix(in srgb, var(--accent) 22%, transparent);
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
}

/* A pinned path a dragged entry would land in. The tint is stronger
   than the "current folder" state so the two never look alike. */
.fm-pin-path.fm-drop-target {
  background: color-mix(in srgb, var(--accent) 22%, transparent);
  color: var(--accent-strong);
  box-shadow: inset 0 0 0 1px var(--accent);
}
```

The drop target can be a folder in the current directory or a pinned path in the sidebar — both are folders, and both are legitimate destinations.

## The command list stops being a second editor

[`4d34aac`](https://github.com/tux-dot-fan/webadb-online/commit/4d34aac79d7253be2d7a62801c8de4ac9c091e46) is the opposite kind of change: mostly deletion.

The Commands tab in the terminal sidebar had grown into a second editor. Every entry showed its command text, carried a delete button, and opened a right-click menu with run / edit / copy / remove. Two ways to manage one list is one too many, and the two lines of text per entry made the list harder to scan than it needed to be.

The sidebar is now a plain run list. Each entry is a single line showing only the title; hovering it reveals the command it actually runs, and clicking it runs it. The per-row delete button, the inline add form, the reset control and the quick-command right-click menu are gone. All of that lives in one place instead — the palette dialog — which keeps the picker, the title field, the highlighted body editor, delete and save, and gains a "Restore defaults" button so the list can still be rebuilt from the built-in palette without leaving the editor.

Two details in that change are worth more than the layout. The dialog still edits a *working copy*, so cancelling leaves the saved list untouched:

```ts
function openEditor(id?: string) {
  const copy = list.map((c) => ({ ...c }));
  setPalette(copy);
  setSelectedId(id ?? copy[0]?.id ?? null);
  setPaletteError(null);
}
```

And an entry whose command text was cleared is refused on save instead of vanishing, because a quick command with no text is not a quick command:

```ts
const empty = cleaned.find((c) => !c.command);
if (empty) {
  setPaletteError(
    t('"{0}" has no command text — give it one or delete it.', {
      0: empty.label || t("Untitled"),
    }),
  );
  return;
}
```

The hover bubble that replaced the always-visible command text is portalled to `<body>`:

```tsx
return createPortal(
  <div
    ref={ref}
    className="shell-cmd-tip"
    role="tooltip"
    style={{ position: "fixed", left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}
  >
    {text}
  </div>,
  document.body,
);
```

That is not decoration. The desktop windows are transformed, and a transformed ancestor becomes the containing block for `position: fixed` descendants — so a fixed-position tooltip rendered inside a window would be positioned against the *window*, not the viewport, and would drift away from the entry it belongs to as the window is dragged. Portalling to `<body>` sidesteps the transform entirely. The bubble is measured after it renders and flips to the other side of the entry when it would overflow the viewport, and it appears 220ms after the pointer lands so that sweeping the mouse down the list does not strobe.

The `title` attribute was replaced by `aria-label` on the run button, because `title` would have put the whole command back into the tooltip that the hover bubble now owns, and because the label carries the command for a screen reader either way.

All of this is only possible because of the internationalisation layer that landed two days earlier, on Sunday: [`12cb92c`](https://github.com/tux-dot-fan/webadb-online/commit/12cb92cf6e081fdad0961b8e29b60d5847b0cd1c) added multi-language support with English, Chinese and Japanese — 5,117 insertions across 39 files, and the single largest architectural change this project has made since the registry refactor.

Its central idea is that **the English source text is the key**, gettext style:

```ts
export function lookup(
  table: MessageTable | undefined,
  fallback: MessageTable,
  key: string,
): string {
  return table?.[key] ?? fallback[key] ?? key;
}
```

English needs no table at all — a missing key renders as itself, which is already correct English. Only the translated locales need entries, and the catalogue for all three languages is checked against the source tree by `lib/i18n/i18n.test.ts`, which fails the build if a `t()` call site is not in the catalogue or if the catalogue carries a key the source no longer uses. The current catalogue holds 563 keys, and the test also verifies that every translated locale keeps every placeholder.

That is why [`4d34aac`](https://github.com/tux-dot-fan/webadb-online/commit/4d34aac79d7253be2d7a62801c8de4ac9c091e46) could add a "Restore defaults" button, rewrite the sidebar hint, and change the empty-entry error message in one afternoon, with the Chinese and Japanese catalogues updated in the same commit and the test suite proving nothing was missed.

## Chrome 159 goes stable today

The milestone schedule says Chrome 159's stable date is **December 8, 2026** — today. The early-stable window opened long before that; the December 2 build `159.0.8154.58/.59` was the first early-stable desktop push, and Chrome for Testing's last-known-good channel still points at `158.0.8127.107`, which is what the same lag looks like the day before a full rollout.

What changes today is that the [Chrome 159 release notes](https://chromestatus.com/release-notes/159) stop being a schedule and become a contract. The WebTransport section of those notes carries five separate shipped features, and for ADB-over-network they are the interesting half:

- **Congestion control** ([feature 5180947573112832](https://chromestatus.com/feature/5180947573112832)) — a `congestionControl` constructor option accepting `"default"`, `"throughput"` or `"low-latency"`, letting the user agent pick the behaviour that fits the session. For an ADB transport this is the difference between a bulk-transfer session and an interactive one, expressed in one option.
- **Keying material export** ([feature 4860330806214656](https://chromestatus.com/feature/4860330806214656)) — `WebTransport.exportKeyingMaterial()` derives session-bound key material, with the WebTransport CONNECT stream ID folded into the TLS exporter context so two sessions over the same HTTP/3 connection never derive the same bytes.
- **Datagram writable streams and prioritisation** ([feature 5183354944225280](https://chromestatus.com/feature/5183354944225280)) — each writable carries mutable `sendGroup` and `sendOrder` attributes, so relative priority among queued data can be expressed rather than approximated.
- **A standardised receive-stream interface** ([feature 5109912169480192](https://chromestatus.com/feature/5109912169480192)) — `WebTransportReceiveStream`, a `ReadableStream` subclass with a `getStats()` that separates `bytesReceived` from `bytesRead`.
- **A datagram readable stream type** ([feature 5148774971342848](https://chromestatus.com/feature/5148774971342848)) — `datagramsReadableType: "bytes"` opts into BYOB reading.

The remaining piece lands next. Chrome 160 goes to early stable on **December 9** — tomorrow — and to stable on **January 5, 2027**, carrying `WebTransport.getStats()` (round-trip time, estimated sending rate, and counts of expired, lost and dropped datagrams, with statistics remaining readable after the connection closes) and the `WebTransportError` API alignment, which carries the full unsigned-long stream error code end to end and makes the error structured-clonable. Chrome 161 branches on December 14, reaches Beta on December 16 and Stable on January 19, 2027.

That last one is a small detail with a large implication: the Chromium commit that reverted the WebUSB `ResetDevice` invalidation — [`575f8b0a12`](https://github.com/chromium/chromium/commit/575f8b0a12073538bca35efa80befee7da17b59a), dated December 5 — landed after the 160 branch cut, so it sits in trunk and ships in Chrome 161 rather than in anything already released. The claim path that ya-webadb depends on stops having a configuration-desynchronisation hazard in the next Chrome release.

There was no activity in the Chromium tree over the last day on the WebUSB or WebTransport paths — the last commits on those directories are the USB revert and the November `WebTransport` cleanup — so the news here is the release itself rather than new code.

And upstream `ya-webadb` is still where it was: the last commit on `main` remains [`a62aacc`](https://github.com/yume-chan/ya-webadb/commit/a62aacc210897b2f1bc3fb2270b94ec033b45575) from November 20, and `@yume-chan/adb-daemon-webusb` is still at `3.0.0-beta.5` on npm, published November 6. The one live upstream item is [PR #882](https://github.com/yume-chan/ya-webadb/pull/882), *feat(hid): add touchscreen emulator*, opened December 3 and still open: 1,117 additions and 374 deletions across the `libraries/aoa` package, adding a HID gamepad with state management and input-report serialisation, and reworking keyboard, mouse and touchscreen handling to be stateful. Touchscreens there support string contact IDs and manage contacts beyond the ten reportable slots. It is a substantial piece of work that has not landed, so there is nothing to consume yet.

## What this means for webadb.online

**The move feature is the first piece of the file manager that is genuinely a file manager.** Before this, reorganising on the device meant a shell command. Now the drag gesture is there, and — more importantly — the rules that decide whether a move is legal are 127 lines of pure functions with a test file, sitting next to the component rather than inside it. The next time the rules change (a copy-instead-of-move gesture, a cross-directory multi-select, an undo) the tests are already there and the device is not needed to iterate.

**The gesture arbitration is the reusable lesson.** The rubber band and the drag wanted the same press, and the resolution was to give the band its own territory — empty space, with padding reserved for it — rather than trying to disambiguate by timing. Timing is the technique you reach for first and it is the one that misbehaves on a trackpad. The 250ms click-suppression window is the exception, not the rule: it exists only because the browser fires a `click` after a `drop`, and it is the same shape as the guard the marquee already had.

**Deleting a second editor from a sidebar is a real feature.** The command list was not broken; it was just two ways to do one thing, and the second way cost two lines of text per entry. The palette dialog already existed and already did everything correctly — including refusing to save an entry with no text. Moving the management surface there and leaving the sidebar to do one job is what made the list scannable. The hover bubble needed a portal to `<body>` because the desktop windows are transformed, which is the same trap the context menus already had to avoid.

**Chrome 159 going stable turns the ADB-over-network plan from a proposal into a schedule.** The browser half of the problem — a transport with real priority control, real backpressure observability, real session-bound key derivation — is now in every user's browser rather than only in the Beta channel. The remaining half is a relay server, and that is still the honest caveat: none of this is usable for ADB-over-network today without one. What changed today is that the platform stopped being the blocker and the server became the only blocker.

**And the internationalisation layer is what made a week of interface work cheap.** 563 keys across three languages, with the catalogue checked against the source tree by a test that fails the build when a string is added without being translated. Every new panel in this project now has to answer a question it never had to answer before — and the answer is one line in three files, enforced by the suite.

---

*Sources for this post: webadb.online commits [`6a9e438`](https://github.com/tux-dot-fan/webadb-online/commit/6a9e43827e1844db29fea8ebd46e7cca802fa981), [`4d34aac`](https://github.com/tux-dot-fan/webadb-online/commit/4d34aac79d7253be2d7a62801c8de4ac9c091e46), [`12cb92c`](https://github.com/tux-dot-fan/webadb-online/commit/12cb92cf6e081fdad0961b8e29b60d5847b0cd1c), [`7e94bdc`](https://github.com/tux-dot-fan/webadb-online/commit/7e94bdc79cf859c5274ad9476baa476714266b1f); `lib/file-move.ts`, `lib/file-move.test.ts`, `lib/adb-client.ts`, `lib/i18n/{store,provider,translate,locales,catalog,collect-keys}.ts`, `lib/i18n/i18n.test.ts`, `components/FileManagerPanel.tsx`, `components/ShellPanel.tsx`, `components/ShellEditorDialog.tsx`, `components/LanguageSwitcher.tsx`, `app/globals.css`; Chrome 159 and Chrome 160 release notes on chromestatus.com and the milestone channel schedule; Chromium commit [`575f8b0a12`](https://github.com/chromium/chromium/commit/575f8b0a12073538bca35efa80befee7da17b59a); `yume-chan/ya-webadb` PR [#882](https://github.com/yume-chan/ya-webadb/pull/882) and commit [`a62aacc`](https://github.com/yume-chan/ya-webadb/commit/a62aacc210897b2f1bc3fb2270b94ec033b45575); npm `@yume-chan/adb-daemon-webusb` publish times; Chrome for Testing `last-known-good-versions.json`. The weekly Chrome Direct Sockets / Origin Trial scan was skipped — it runs on Mondays.*
