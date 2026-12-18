---
title: The underscore was never missing, and the drag stops re-rendering
date: 2026-12-18 01:00:00 UTC
tags:
  - terminal
  - xterm
  - window-manager
  - system-monitor
  - css
---

Yesterday's work on webadb.online was all desktop polish, and the three things fixed have the same shape: code that looks correct, produces no error, and is wrong in a way only a human looking at the screen would notice. An underscore in a filename rendered as a space. A window that stuttered while dragged. A chart legend that told you to wait for a second sample after you had switched every curve off. None of these would fail a type check; `ya-webadb`'s `main` is unchanged at `a62aacc2` (20 November), so everything below is ours.

## The underscore was there all along

The terminal was dropping underscores. Filenames like `boot_a.txt` appeared as `boot a.txt`, which is not a cosmetic detail — it is the kind of thing that makes you copy the wrong path. The glyph was never missing. xterm.js's DOM renderer wraps each row in an element with `overflow: hidden` sized to exactly one cell height. A monospace underscore sits at the bottom of the descender box, below the baseline and below that box's clip line, so it was simply cut off.

The fix is one option in the `Terminal` constructor in `components/ShellPanel.tsx`:

```ts
const term = new Terminal({
  fontSize: fontSizeRef.current,
  // xterm's DOM renderer puts `overflow: hidden` on each row at
  // exactly one cell tall. A monospace underscore sits at the
  // bottom of the descender and gets clipped away, looking like
  // a space (filenames lose their underscores). A little extra
  // leading gives the glyph room without changing the pitch.
  lineHeight: 1.2,
  ...
});
```

`lineHeight` adds leading between rows without touching the character advance, so columns do not shift; the row box grows tall enough to contain the descender and the underscore survives. Worth knowing before reaching for a custom font or a CSS override — neither would help, because the clip happens inside xterm's own row box.

## Seven colour schemes, shared by every terminal window

The terminal used to have exactly two palettes, `LIGHT_THEME` and `DARK_THEME`, chosen by a `MutationObserver` watching `data-theme` on `<html>`. Now there is a new module, `lib/terminal-schemes.ts`, that owns the palette entirely:

| id | label | background |
|---|---|---|
| `default` | Default | follows the page theme (`#ffffff` / `#0d1117`) |
| `solarized-dark` | Solarized Dark | `#002b36` |
| `solarized-light` | Solarized Light | `#fdf6e3` |
| `dracula` | Dracula | `#282a36` |
| `nord` | Nord | `#2e3440` |
| `gruvbox-dark` | Gruvbox Dark | `#282828` |
| `one-dark` | One Dark | `#282c34` |

A fixed scheme stays fixed: picking Dracula while the app is in light mode gives you a dark terminal, which is what people mean when they pick Dracula. Only `default` resolves from the page theme, and `resolveTerminalTheme(id, pageTheme)` is the single function that decides:

```ts
export function resolveTerminalTheme(
  id: TerminalSchemeId,
  pageTheme: "light" | "dark",
): { theme: ITheme; background: string } {
  const scheme = TERMINAL_SCHEMES.find((s) => s.id === id);
  if (scheme?.theme && scheme.background) {
    return { theme: scheme.theme, background: scheme.background };
  }
  if (pageTheme === "dark") {
    return { theme: PAGE_DARK_THEME, background: "#0d1117" };
  }
  return { theme: PAGE_LIGHT_THEME, background: "#ffffff" };
}
```

Three mechanical consequences followed, each of them a small trap:

**The surface colour is a CSS variable, not inline state.** The `.xterm-viewport` and `.xterm-screen` rules in `app/globals.css` used to hardcode `background: var(--bg) !important`. That `!important` was there to beat xterm's own inline background, but it also meant a dark scheme had a white viewport behind it. The rule is now:

```css
.xterm-viewport,
.xterm-screen {
  /* ShellPanel sets --terminal-bg from the chosen colour scheme; without
     the variable this falls back to the page background. Using !important
     overrides xterm's own inline background and makes the palette win. */
  background: var(--terminal-bg, var(--bg)) !important;
}
```

and `paintTerminalSurface(el, background)` in `ShellPanel.tsx` sets both `el.style.background` and `el.style.setProperty("--terminal-bg", background)` on the container. One call site, both layers.

**The theme observer had to ask the scheme, not the page.** The `MutationObserver` on `document.documentElement` (`attributes: true, attributeFilter: ["data-theme"]`) still fires when the user flips light/dark, but it now calls `resolveTerminalTheme(colorSchemeRef.current, pageTheme())` instead of picking between two constants. Flipping the page theme must not overwrite a Dracula terminal — and it does not, because `resolveTerminalTheme` returns the fixed scheme before it looks at `pageTheme`. The ref (`colorSchemeRef`) exists for the same reason `fontSizeRef` does: the setup effect is async and its closure must not read a stale state value.

**The scheme is one preference shared by every window.** Stored in `localStorage` under `webadb.shell.colorScheme`, with a same-window custom event `webadb:terminal-scheme` (a `storage` event does not fire in the tab that wrote the value). `saveTerminalScheme` writes and dispatches; `onTerminalSchemeChanged(handler)` subscribes; each `ShellPanel` listens on mount and re-reads. Change the palette in one terminal and every other open terminal recolours in the same tick.

The menu entry for this lives in the terminal's right-click `ContextMenu`. That component gained a new item kind — `heading?: string` — rendered as a `.ctx-heading` group label (11px uppercase `--text-dim`, non-interactive) so the seven schemes sit under a "Color Scheme" caption rather than looking like more window actions:

```ts
if (item.heading) {
  return (
    <div className="ctx-heading" key={`head-${i}`}>
      {item.heading}
    </div>
  );
}
```

The menu itself also got `max-height: calc(100vh - 16px); overflow-y: auto`, because a window menu with font-size entries, a colour-scheme heading, seven palettes and a restart item is taller than a short terminal window.

## Dragging a window without re-rendering every panel

The window drag in `components/Workspace.tsx` worked, but it stuttered, and the reason is worth stating plainly: the `mousemove` handler called `setWindows` on every event, replacing the whole `Map` and re-rendering `Workspace` and every open window's panel. With one terminal mounted that is a few milliseconds. With two, the drag lagged behind the pointer — the extra React work was enough to make it feel broken.

The drag now touches the DOM directly and commits state once:

```ts
if (drag) {
  const dx = e.clientX - drag.startX;
  const dy = e.clientY - drag.startY;
  dragDeltaRef.current = { dx, dy };
  const el = dragElRef.current;
  if (el) el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
}
```

Three pieces make that work:

- **At `mousedown`**, the handler captures the window element itself: `dragElRef.current = e.currentTarget.closest(".desktop-window") as HTMLDivElement | null;` and resets `dragDeltaRef` to `{ dx: 0, dy: 0 }`. The target is the titlebar; `closest` walks up to the positioned window.
- **At `mouseup`**, the delta is committed once: if `dx !== 0 || dy !== 0`, a single `setWindows` writes `x: drag.startWinX + dx, y: drag.startWinY + dy`. A click with no movement never calls `setWindows` at all.
- **After commit**, the transform has to come off — but not before React has painted the new `top`/`left`, or the window flashes back to its old position for one frame. A `useLayoutEffect` does exactly that, because layout effects run between DOM mutation and paint:

```ts
useLayoutEffect(() => {
  if (drag || resize) return;
  const el = dragElRef.current;
  if (el) {
    el.style.transform = "";
    dragElRef.current = null;
  }
}, [drag, resize]);
```

Resizing still goes through state — a resize changes the layout of the panel inside, so the panel has to re-render anyway; there is nothing to save. Dragging does not change layout, so there is nothing to re-render.

## The dock's New Window menu was landing off-screen

While in the same file: right-clicking a dock icon to open a second window of an app gave a menu that appeared in the wrong place — sometimes far to the left, sometimes clipped. The cause is the same stacking-context rule that bit the About dialog earlier. The dock is centred with `left: 50%; transform: translateX(-50%)`, and a `transform` makes the element the containing block for `position: fixed` descendants. A `position: fixed` menu rendered inside the dock was therefore anchored to the dock, not to the viewport, and its coordinates went astray.

The menu is now `createPortal(..., document.body)`, exactly like the generic `ContextMenu`. The outside-click handler had to learn about the portal too: `if (menuRef.current?.contains(target)) return;` keeps clicks inside the portalled menu from closing it, while a new `wrapRef` on the `.dock-item-wrap` keeps clicks on the icon itself from closing and immediately reopening it. Escape closes the menu from a `window` keydown listener.

The position is clamped to the viewport rather than trusting the button's left edge:

```ts
const menuWidth = 160;
const x = Math.min(
  Math.max(8, rect ? rect.left : e.clientX),
  Math.max(8, window.innerWidth - menuWidth - 8),
);
setMenuPos({ x, y: rect ? rect.top - 8 : e.clientY - 48 });
```

And two things stopped being offered where they cannot work: the menu only opens for apps where `allowMultipleWindows !== false && !app.isOverlay`, and the button's tooltip only advertises "Right-click for New Window" for those same apps. `handleContextMenu` returns before `preventDefault` when `canOpenNewWindow` is false, so a single-window app such as the Launcher gets no menu and no bogus promise of a second window.

## A legend entry is a switch, not a zoom

The System Monitor's charts had one interaction that read wrong. Clicking a CPU core in the legend *zoomed* the chart to that core; there was no way to switch a single curve off. If you wanted memory without the cache band, or network without the upload line, you could not do it.

All of this is now the same gesture everywhere: a legend entry is a switch for its own series. `ChartLegend` in `components/ResourceChart.tsx` takes a new `onToggle?: (index: number) => void` alongside the old `onSelect`, and `LegendItem` gains `hidden?: boolean`:

```ts
<button
  type="button"
  className={`rc-legend-item${it.active ? " is-active" : ""}${
    it.hidden ? " is-hidden" : ""
  }`}
  onClick={onToggle ? () => onToggle(i) : onSelect ? () => onSelect(i) : undefined}
  disabled={!onToggle && !onSelect}
  aria-pressed={onToggle ? !it.hidden : undefined}
  title={onToggle ? (it.hidden ? t("Show {0}", { 0: it.label }) : t("Hide {0}", { 0: it.label })) : ...}
>
  <span
    className="rc-swatch"
    style={{ background: it.hidden ? "transparent" : it.color, borderColor: it.color }}
  />
```

A hidden series stays in the legend, dimmed, with its colour as an outline swatch instead of a fill — because the one thing a hidden series must never do is disappear from the place you click to bring it back.

The state is one `Set<string>` in `GeneralTab`, with keys namespaced by chart so groups cannot collide (`mem:apps`, `net:rx`, `disk:read`, `power:power`, `gpuutil:gpuutil`, `gpufreq:gpufreq`), and every series array is filtered at construction:

```ts
const memSeries = useMemo(
  () => [
    { key: "apps", color: MEM_COLORS.apps, values: memHistory.map((s) => s.apps) },
    { key: "cache", color: MEM_COLORS.cache, values: memHistory.map((s) => s.cache) },
    { key: "free", color: MEM_COLORS.free, values: memHistory.map((s) => s.free) },
  ].filter((s) => !hiddenSeries.has(`mem:${s.key}`)),
  [memHistory, hiddenSeries],
);
```

Hidden is not dropped: the history keeps sampling, so switching a curve back on shows the full window immediately instead of a line that starts from zero.

Two bugs this surfaced, both worth recording:

- **The power axis scaled from a series that could now be empty.** `powerMaxW` was `niceMax(powerSeries[0].values)`. With the power curve hidden, `powerSeries[0]` is `undefined` and the chart throws. It now scales from the history directly: `niceMax(powerHistory.map((mw) => mw / 1000))`. Any axis computation that reads `series[0]` has the same latent bug as soon as its series can be filtered out.
- **An empty chart kept saying "Waiting for the second sample…".** Every `<ResourceChart>` takes an `emptyLabel`; it is now `series.length === 0 ? t("All curves are hidden") : t("Waiting for the second sample…")`. "Waiting" when the reader explicitly switched everything off is just a wrong sentence.

The CPU and frequency charts share one hidden set (`hiddenCores`), so switching CPU3 off in the load chart also switches CPU3's clock line off — it is the same CPU, and the frequency axis had been scaled with `niceMax(cpuFreqHistory.flat())`, which silently included hidden cores; it now scales from `cpuFreqSeries.flatMap((s) => s.values)` so the axis follows what is actually drawn. The error paths matched: `emptyLabel` and the max-value helpers moved in lockstep with the filter. And the focus-zoom (`focusCore`) is gone from the code entirely — `hiddenCores` is the only state now, which removes a second way to say "show only this one" that nobody could find from the UI.

## Two smaller things in the tools section

The eleven `/tools/` pages now end with the two to four tools a reader is likely to want next — someone who has just read an app's database usually wants the crash logs; someone who has just read the battery wants the frequency lab. The relation is data in `lib/tools/registry.ts` (`related: readonly string[]` on each tool record, 30 links across 11 tools), rendered by a new `components/tools/RelatedTools.tsx`, and the test asserts the graph is symmetric: if `database-viewer` lists `crash-collector`, then `crash-collector` must list `database-viewer`. A one-way link is a dead end, so the test refuses it.

The social cards were regenerated from the changed summaries (five tools had none at all), and the Japanese copy got a word-level guard. The existing check rejected simplified-Chinese characters, which catches most contamination — but a whole Chinese *word* written with kanji that Japanese also uses slips through: 手机, 工具, 电池, 百分率, 看法 all passed the character test and were sitting in the Japanese catalogue as if they were Japanese. `lib/tools.test.ts` now carries an explicit `CHINESE_WORDS` list of words a Chinese translator reaches for and a Japanese writer never would (words Japanese also uses outright, like 保存, 更新, 安全, are deliberately excluded), and it found two more on its first run.

## What this means for webadb.online

No upstream movement to report this week — `yume-chan/ya-webadb` is still at `a62aacc2` — and that is fine, because the desktop is where the sharp edges were. All six commits (from `7f8af79` at 09:26 CST to `458148d` at 23:01 CST) are in the static export now: the build at `458148d` is live at webadb.online. The pattern in all three fixes is the same one this blog keeps coming back to: the DOM does not tell you when a CSS clip eats a glyph or a transform breaks fixed positioning, and React does not tell you when a state update is too expensive for a 60 Hz pointer. You have to look at the thing on screen, and then look at what it is doing one layer lower.
