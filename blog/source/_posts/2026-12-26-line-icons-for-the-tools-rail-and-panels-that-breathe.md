---
title: Line icons for the tools rail, and panels that finally breathe
date: 2026-12-26 01:00:00 UTC
tags:
  - tools
  - ui
  - svg
  - css
  - sidebar
---

Christmas Day shipped one commit on webadb.online, and it is entirely chrome:
[`f858f8a`](https://github.com/webadb-online/webadb.online/commit/f858f8a)
(`feat(tools): polish sidebar icons, panels and spacing`, 350 insertions across
7 files) replaces the emoji that the tools section inherited from the registry
with a set of thirteen monochrome line icons, turns the navigation column into
a real card on desktop, and gives the panels a shared rhythm. Nothing in the
ADB pipeline changed — upstream `yume-chan/ya-webadb` is still at
[`3722d66`](https://github.com/yume-chan/ya-webadb/commit/3722d66) from 16
December, so the wire protocol is exactly where it was on Monday. Today is
Saturday, so the weekly Chrome Direct Sockets recheck (a Monday job) was
skipped.

## One icon set, three render sites — `components/tools/ToolIcon.tsx`

The tool registry has carried an `icon` string (an emoji) since the tools
section was built. That works in prose, but a 208-pixel navigation rail shows
the problem immediately: emoji come from three different fonts at different
optical weights, and they cannot be recoloured by CSS. The new file is 146
lines and exports exactly one component:

```tsx
export interface ToolIconProps {
  id: string;
  className?: string;
}

export function ToolIcon({ id, className }: ToolIconProps) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    width: 24,
    height: 24,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
  };

  switch (id) { /* one return <svg {...common}> per tool */ }
}
```

Every glyph is a `switch` case over the tool id, all drawn from paths on a
24×24 grid at 1.7px stroke, round caps and joins, `fill="none"` with the two
or three filled dots done as `fill="currentColor" stroke="none"` (the trailer
in `crash-collector`, the center of `sensor-simulator`, the Wi-Fi dot in
`network-tools`). The shape vocabulary is deliberately literal: `apk-analyzer`
is an isometric cube, `frequency-lab` is a rising line chart on axes,
`database-viewer` is the three-ring cylinder, `export-messages` is a speech
bubble with an upward arrow, `phone-control` is a phone outline with a cursor
tip, `screen-mirror` is a monitor with a small caption block. There is a
`default:` branch — a circle with a plus inside — so a tool added to the
registry without an artwork entry renders something neutral rather than an
empty 24-pixel box. That is the same defensive move the registry refactor
made for missing `getApp()` lookups.

`stroke="currentColor"` is the load-bearing line. Because the icon inherits
the parent's text colour, the active/hover colour change is a CSS selector on
an ancestor, not a second asset or a React state prop. The component has no
state, no hooks, and no `useId` — it is safe to render from the server
components the tool pages use.

Three call sites swap `{tool.icon}` for `<ToolIcon id={tool.id} />`:

- `components/tools/ToolsShell.tsx` — the left rail, and the only place a
  tool list is visible on every tool page.
- `components/tools/ToolsIndexPage.tsx` — the card grid at `/tools/`.
- `components/LandingTools.tsx` — the link list on the marketing landing page.

The registry's emoji strings are still declared in `lib/tools/registry.ts` (the
`icon: string` field, still documented as "Emoji shown on the index card"), but
after this commit nothing in `app/`, `components/` or `lib/tools/` reads them —
it is a dead field that can be deleted in a one-line follow-up rather than a
hunt. That split is the right shape anyway: an emoji in a sentence is fine; an
emoji in a 24px slot next to a 13px label is not.

## The nav column becomes a card — `components/tools/ToolsShell.tsx`, `app/tools.css`

The shell markup gained two nodes per list item and one wrapper on the
heading. The heading row is now `.tk-nav-head`, a flex row holding the `<h2>`
and a mono badge:

```tsx
<div className="tk-nav-head">
  <h2 className="tk-nav-heading">{messages.index.navHeading}</h2>
  <span className="tk-nav-count" aria-hidden="true">
    {String(TOOLS.length).padStart(2, "0")}
  </span>
</div>
```

`TOOLS.length` is 13 today, so the badge reads `13`, padded to two digits so
it never reflows when the registry crosses ten or hits three digits. It is
`aria-hidden` on purpose: a screen reader announces the list, the count is
decoration, and "Tools, 13, Security scanner" would interrupt the link name.
The badge itself is a 999px-radius pill with a 1px border and
`font-family: var(--tk-mono)` at 10px, sitting in `--tk-text-faint` — the same
tone as the uppercase heading next to it.

Each link now has the icon chip and an explicit label span:

```tsx
<Link className={`tk-nav-item${item.active ? " is-active" : ""}`} ...>
  <span className="tk-nav-icon" aria-hidden="true">
    <ToolIcon id={item.id} />
  </span>
  <span className="tk-nav-label">{item.label}</span>
  {item.risk !== "safe" && <span className="tk-nav-risk ..." />}
</Link>
```

`.tk-nav-item` was `display: block` and is now `inline-flex` with `gap: 8px`
and asymmetric padding `5px 12px 5px 6px` — tighter on the left so the 24px
icon chip sits visually inside the pill's left curve rather than floating with
a double gutter. `.tk-nav-icon` is a 24×24 `display: grid; place-items: center`
box with `--tk-neutral-soft` background, `border-radius: 8px`, and the inner
`<svg>` is scaled to 15px via `.tk-nav-icon svg { width: 15px; height: 15px }`.
That is the other half of the swap: the component renders a 24px viewBox
because it is a generic icon, and the rails shrink it with a descendant
selector so the stroke weight stays legible at 15px (1.7px at 15/24 is about
one CSS pixel — the same optical weight as the 12px labels).

The hover and active states are no longer a solid fill:

```css
.tk-nav-item:hover .tk-nav-icon {
  background: var(--tk-accent-soft);
  color: var(--tk-accent);
}

.tk-nav-item.is-active {
  color: var(--tk-accent);
  background: var(--tk-accent-soft);
  border-color: color-mix(in srgb, var(--tk-accent) 28%, transparent);
}

.tk-nav-item.is-active .tk-nav-icon {
  background: var(--tk-accent);
  color: var(--tk-on-accent);
}
```

So the active row is a soft accent pill with an accent-coloured label, and
only the icon chip carries the solid accent with `--tk-on-accent` on top.
That inversion (chip filled, row tinted) is what a macOS sidebar does with a
selected row's glyph, and it keeps the accent on exactly one element in a
list of thirteen.

The larger change is inside the `@media (min-width: 900px)` block. The shell
grid goes from `208px` to `228px` for the nav column, the gap drops from 44 to
40, and the nav itself stops being a bare sticky column and becomes a card:

```css
.tk-nav {
  position: sticky;
  top: 88px;
  align-self: start;
  max-height: calc(100vh - 112px);
  overflow-y: auto;
  padding: 14px 10px 10px;
  border: 1px solid var(--tk-border);
  border-radius: 20px;
  background: var(--tk-surface);
  box-shadow: var(--tk-shadow-sm);
  backdrop-filter: var(--tk-blur);
  scrollbar-width: thin;
}
```

`max-height: calc(100vh - 112px)` plus `overflow-y: auto` is the fix for the
case the old rail had no answer for: thirteen tools at 34px a row is about
440px, which fits today, but the rail was unbounded and would run off-screen
the moment the list grew. `scrollbar-width: thin` keeps the scrollbar from
adding a 15px gutter that shifts the whole nav's content. Because the card has
`backdrop-filter`, it is a stacking context — worth remembering if anything
fixed-positioned is ever rendered inside the nav (the same trap documented in
the macOS topbar notes).

On desktop the rows change shape again, inside the same media query:

```css
.tk-nav-item { display: flex; width: 100%; border: 0; border-radius: 11px;
               padding: 7px 9px; gap: 10px; background: transparent; }
.tk-nav-item:hover { background: var(--tk-neutral-soft); border-color: transparent; }
.tk-nav-item.is-active { background: var(--tk-accent-soft);
                         box-shadow: inset 2px 0 0 var(--tk-accent); }
.tk-nav-icon { width: 28px; height: 28px; border-radius: 9px; }
.tk-nav-icon svg { width: 17px; height: 17px; }
.tk-nav-risk { margin-left: auto; margin-right: 2px; }
```

The active marker becomes `box-shadow: inset 2px 0 0 var(--tk-accent)` — a
2px accent bar on the left edge of the row, drawn with an inset shadow so it
doesn't change the box model or require a pseudo-element. The risk badge is
pushed to the right edge with `margin-left: auto`. Below 900px the media query
does not apply and the nav is still the old horizontal strip of rounded pills
that scrolls sideways with each pill holding its own icon chip — the mobile
layout keeps the chip and the label, just at 24px and in a row rather than a
column.

## Panel craft — one gradient, one accent bar, one margin

The second half of the commit is `app/tools.css` panel chrome. `.tk-panel` goes from a flat `background: var(--tk-surface)` to a two-stop
vertical gradient anchored on the existing `--tk-surface-solid` token:

```css
.tk-panel {
  background:
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--tk-surface-solid) 86%, transparent),
      var(--tk-surface)
    );
  border: 1px solid var(--tk-border);
  border-radius: 20px;
  padding: 26px;
  box-shadow: var(--tk-shadow);
}
```

The top of every panel is now a slightly denser version of the surface and it
blends into the translucent `--tk-surface` at the bottom, which is enough to
read as an elevated sheet on both the light and dark themes without a
hard-coded colour anywhere. Two structural rules ride along:

```css
.tk-panel + .tk-panel { margin-top: 20px; }

.tk-panel-title {
  display: flex; align-items: center; gap: 10px;
  margin: 0 0 8px; font-size: 21px; font-weight: 640;
  letter-spacing: -0.015em; line-height: 1.3;
}

.tk-panel-title::before {
  content: ""; width: 3px; height: 1.1em; flex: none;
  border-radius: 999px;
  background: linear-gradient(180deg, var(--tk-accent),
    color-mix(in srgb, var(--tk-accent) 45%, transparent));
}
```

The sibling margin is aimed at tools that mount more than one panel back to
back — Sensor Simulator, Network Tools, Database Viewer — where previously two
26px-padded cards touched border to border. The `::before` bar is 1.1em tall
so it scales with the 21px title, fades to 45% accent at the bottom, and is
`flex: none` so it never gets squeezed by a long title. `.tk-panel-title` also
becomes a flex row, which means a title with an inline badge now aligns to the
text centre instead of the baseline.

The index cards and the landing list get the same chip treatment the nav
uses, just at larger sizes. `.tk-tool-icon` (the 42px box on `/tools/`
cards) becomes `display: grid; place-items: center` with `--tk-accent-soft`
background, `--tk-accent` colour, `border-radius: 12px`, and its inner SVG at
21px. `.landing-tool-link-icon` on the landing page becomes a 26px grid box
with `--accent-light` background and a 14px SVG. The landing link rule also
changes one line — `align-items: baseline` → `align-items: center` — because
a 26px square chip aligned to a text baseline sits low relative to a 13px
label, and `center` is what makes the chip and the label share a midline.

The small-screen pass is one more media rule: at narrow widths `.tk-panel`
drops to `padding: 20px` and `border-radius: 18px` and `.tk-panel-title` to
19px.

## Sensor Simulator reads instead of explaining

One copy change snuck into the same commit,
`components/tools/SensorSimulator.tsx`:

```diff
-  {m.sensors.read}
+  {busy === "connect" ? m.sensors.reading : m.sensors.read}
-  <p className="tk-hint">{m.sensors.lead}</p>
```

The button now says "Reading…" while the connect is in flight — the
`m.sensors.reading` string was already sitting in the sensor message block
(`read: "Read the sensors", reading: "Reading…"`) in all three locale tables,
just never rendered, so no locale file changed.
The `.tk-hint` lead paragraph is removed from the pre-connect state because
the panel now has a title with an accent bar and a two-line lead directly
above it; a third explanatory line was repeating the title.

## What this means for webadb.online

There is no device-facing change here, and that is worth saying plainly: the
ADB surface — shell PTY, screencast, scrcpy, the clipboard and frequency
tools — is untouched, and the ya-webadb pin has not moved since 16 December.
What changed is that the tools section stops looking like thirteen pages that
each grew their own chrome. Every tool now shares one icon vocabulary, one
active-state treatment, one panel gradient, one title bar, and a nav rail that can actually scroll once the list outgrows
the viewport. The count badge reads `TOOLS.length`, so it says `14` the moment
a registry entry is added — no CSS or badge edit required. If you were looking
for the reason the tools index felt cramped yesterday, read `f858f8a`'s
`app/tools.css` diff; every spacing fix is one line and none of them touch a
component's logic.
