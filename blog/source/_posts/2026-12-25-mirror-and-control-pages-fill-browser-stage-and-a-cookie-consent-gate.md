---
title: Mirror and control pages, a fill-browser stage, and a cookie consent gate
date: 2026-12-25 01:00:00 UTC
tags:
  - scrcpy
  - tools
  - consent
  - seo
  - headers
---

Four commits landed on webadb.online on 24 December, and together they turn the
Scrcpy work of the past two weeks into two indexable tool pages — screen
mirroring and phone control — then give the stage a presentation mode that
doesn't need the Fullscreen API, give the landing page a connection guide that
explains the two ways WebUSB normally fails, and put the whole site behind a
real consent gate with the COEP exceptions that advertising iframes need. The
headline numbers: `c5959a5` adds 3,193 lines across 32 files, `4904974` adds
991, `39f839b` adds 1,469, and `16a718b` adds 141. Upstream
`yume-chan/ya-webadb` did not move — still at
[`3722d66`](https://github.com/yume-chan/ya-webadb/commit/3722d66) from 16
December — so everything below is local work starting at `938e856`, the
previous day's blog commit. Today is Friday, so the weekly Chrome Direct
Sockets recheck (Monday's job) was skipped.

## One panel, two pages, three languages — `c5959a5`

The tools section gained two entries: `/tools/screen-mirror/` and
`/tools/phone-control/`, each with localized siblings under `/tools/zh-CN/`
and `/tools/ja/`. Both pages mount the same component,
`components/tools/ScrcpyTool.tsx` (523 lines), with a `mode` prop:

```tsx
type ScrcpyToolMode = "mirror" | "control";

export interface ScrcpyToolProps {
  mode: ScrcpyToolMode;
  locale: Locale;
  messages: ScrcpyToolMessages;   // MirrorMessages | ControlMessages
}
```

`mirror` sends no input; `control` additionally forwards pointer, wheel and
keyboard events through `lib/scrcpy/input.ts` (`ScrcpyCanvasInput`,
`injectKeyTap`, `keyCodeForKeyboardKey`, `AndroidKeyCode`). The pipeline
underneath is the existing one: fetch the official scrcpy server from
`/scrcpy/`, push it over ADB, start it with `adb reverse` (falling back to
forward), and consume video as WebCodecs chunks and audio as Opus. The visible
difference from earlier iterations is the progress model — the step list is
fixed and ordered:

```tsx
const STEP_ORDER: ScrcpyProgressKind[] = [
  "fetching-server",
  "pushing-server",
  "starting-server",
  "video-config",
  "first-frame",
  "playing",
];
```

and each step is translated through a `stepKey()` switch into
`m.steps.{fetching,pushing,starting,config,firstFrame,playing}` so the overlay
speaks the page's language, not a console string.

The message types grew accordingly in `lib/tools/messages/types.ts`:
`ScrcpyPanelMessages` (buttons, connection states, the six step labels,
`fullscreenUnavailable`), and `MirrorMessages` / `ControlMessages`, each
carrying `metaTitle`, `metaDescription`, `badges`, `warning`, `how`, `limits`
and `faq`. That is 134 lines per locale per tool in
`lib/tools/messages/pending/` — six files, two tools × three locales — plus the
264-line blocks merged into `en.ts`, `ja.ts` and `zh-CN.ts`. The pages are
**server components**: every word of the body, including the danger notice,
is in the initial HTML in that page's language, so a crawler without JS sees
the whole page and the warning cannot be dismissed or scrolled past.

Each page carries its own metadata: a canonical URL, `hreflang` alternates for
en / zh-CN / ja plus `x-default` pointing at English, and a per-locale social
card at `/og/<tool>-<locale>.jpg` (1200×630, six new JPEGs in `public/og/`).
JSON-LD is three documents stacked into one array: `WebApplication`,
`breadcrumbJsonLd(...)`, and `howToJsonLd(...)`. The HowTo generator is
covered by `lib/tools/howto.test.ts`, which enumerates every tool that has a
step list; the commit adds `"mirror"` and `"control"` to that list, so a third
tool page that forgets its steps fails the test rather than shipping an empty
schema block.

## The fill-browser stage — `16a718b`

Scrcpy has had a fullscreen button for a while, and `toggleFullscreen()` is
still there, but `requestFullscreen()` is a request, not a guarantee: it is
rejected in plenty of contexts (no user gesture left in the chain, an iframe
that lacks `allowfullscreen`, a browser that pops a "press Esc to exit" toast),
and `lib/scrcpy` doesn't control the browser's own chrome either way. So the
commit adds a second presentation mode that is purely in-page —
`isFill`, toggled by a new toolbar button labelled `fillBrowser` in the panel
messages (the same two strings, `fillBrowser` and `exitFill`, went into all
three locales and the pending files).

The CSS is one class swap on the stage:

```css
.tk-scrcpy-stage.is-fill {
  position: fixed;
  inset: 0;
  z-index: 2147482000;
  width: auto;
  height: auto;
  min-height: 0;
  max-height: none;
  aspect-ratio: auto;
  border: 0;
  border-radius: 0;
  background: #000;
}
.tk-scrcpy-stage.is-fill .tk-scrcpy-canvas {
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
}
```

The z-index is deliberately in the middle of the 32-bit range so nothing in
the page — topbar, dock, progress overlay — can land above the stage, and the
`inset: 0` fixed positioning means the page chrome disappears without the
browser's fullscreen transition or its address bar being hidden. The stage's
rounded corners and aspect-ratio box are reset because the fill mode is
edge-to-edge black.

Two details make the mode usable rather than a trap:

- **Escape is captured.** When `isFill` flips on, an effect stores the previous
  `document.body.style.overflow` and `document.documentElement.style.overflow`,
  sets both to `hidden`, and registers a `keydown` listener on `window` with
  `capture: true`:

  ```tsx
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setIsFill(false);
    }
  };
  window.addEventListener("keydown", onKey, true);
  ```

  The capture phase matters: the stage also participates in keyboard input
  forwarding, and a listener on a descendant that stops propagation would
  otherwise swallow the Escape before the handler saw it. `stopPropagation()`
  also keeps the Escape from reaching any other modal/close handlers on the
  page. The cleanup restores the exact prior inline `overflow` values rather
  than writing `""`, so a page that had set its own overflow isn't clobbered.

- **The two modes are mutually exclusive.** `toggleFill()` exits the Fullscreen
  API first, if `document.fullscreenElement` is set, before flipping `isFill`
  on; `toggleFullscreen()` sets `setIsFill(false)` after a successful
  `requestFullscreen()` so the in-page overlay isn't left underneath the
  native fullscreen layer. `stop()` resets `isFill` too, so stopping the stream
  never strands a black rectangle over the page. And the exit control is not
  only the toolbar button — a floating pill sits top-right inside the stage:

  ```css
  .tk-scrcpy-fill-exit {
    position: absolute;
    top: 12px;
    right: 12px;
    z-index: 4;
    padding: 8px 13px;
    border: 1px solid rgba(255, 255, 255, 0.28);
    border-radius: 999px;
    background: rgba(8, 12, 20, 0.72);
    color: #fff;
    backdrop-filter: blur(12px);
  }
  ```

  It is `absolute` inside the stage, not `fixed` — `backdrop-filter` establishes
  a containing block for fixed descendants, and the stage is already the fixed
  layer.

One subtlety about the mode being "fill the **tab**": the fixed overlay spans
the viewport *below* the browser's own address bar. That is the honest trade:
the user gets the whole page area with no site chrome and Esc to leave, without
the browser ever showing its own "is full screen" notice.

## The first connection gets a guide — `4904974`

The landing page's connect callout has always printed the raw error from
WebUSB. Those strings are the problem: the two failures that account for
almost every "it will not connect" report produce completely different
messages, and neither tells the user what to do. `components/ConnectionGuide.tsx`
is new and does the classification explicitly:

```ts
export type ConnectGuideReason = "setup" | "no-device" | "auth";

export function classifyConnectError(error: string): ConnectGuideReason | null {
  const text = error.toLowerCase();
  if (text.includes("no device was selected") ||
      text.includes("no compatible device") ||
      text.includes("no device")) return "no-device";
  if (text.includes("access denied") ||
      text.includes("unauthorized") ||
      text.includes("not authorized") ||
      text.includes("authentication") ||
      text.includes("rsa") ||
      text.includes("permission")) return "auth";
  return null;
}
```

`no-device` means the browser's picker closed without a phone — USB debugging
off, a charge-only cable, a locked screen. `auth` means the phone is showing
the "Allow USB debugging?" prompt and nobody has tapped it (or the stored RSA
key was rejected and the prompt is new). A `null` return means it is some other
error and the raw text stays on screen.

The dialog has four ordered steps — turn on USB debugging (tap Build number
seven times), plug in a data cable, pick the phone in the browser dialog, tap
Allow on the phone — each with a title, a body, and a one-line detail. It is
rendered with `createPortal(dialog, document.body)`; that is the same rule the
context menu follows, because the callout sits inside layout containers that
may establish a stacking context, and a modal that only covers a card is
worse than no modal. Escape closes it, and `onRetry` offers a second button,
"Try connecting again", that closes the guide and re-runs `connect()`.

The callout also gained two live prompts tied to the connection state machine
instead of the error string:

```tsx
{state.kind === "requesting" && (
  <p className="connect-callout-hint connect-callout-step">
    Pick your phone in the browser dialog. If the list is empty, USB debugging may be off.
  </p>
)}
{state.kind === "connecting" && (
  <div className="connect-auth-hint" role="status">
    <strong>Look at your phone.</strong>{" "}
    If a USB debugging prompt is showing, unlock the phone and tap Allow.
    ...
  </div>
)}
```

The guide opens automatically when `classifyConnectError(error)` matches, and
a small "connect-guide-link" button reopens it in `setup` mode for anyone who
wants the instructions before failing first. Every string goes through the
`useI18n()` `t()` path, so the three locales carry 31 new keys each.

The same commit pulled the tools section onto the homepage: a new
`components/LandingTools.tsx` renders four category columns derived from
`TOOL_CATEGORY_ORDER` in `lib/tools/registry.ts`, and each link's label comes
from `messagesFor(locale).index.tools[id]`. The registry itself grew two
fields per entry — `category` (`"mirror" | "inspect" | "tune" | "clean"`) and
`icon` — and `ToolsIndexPage.tsx` now groups its list by the same categories
in the same order. The landing hero's CTA row gained a "🧰 Browser tools →"
link pointing at `/tools/` (or `/tools/<locale>/`).

## A consent gate, policy pages, and COEP scoped to the app — `39f839b`

This is the first commit on the site that touches advertising readiness, and
it is mostly a headers and routing story.

**Five policy pages** live in a route group `app/(legal)/` with their own
layout (a plain legal header, no desktop chrome, all links hardcoded):
`/about/`, `/contact/`, `/privacy/`, `/terms/`, `/cookies/`. The privacy page
is the substantive one — twelve numbered sections starting with "1. Device and
file data" (what the browser holds, that file contents stay in the browser),
"2. Information we process", "3. Cookies and similar technologies",
"4. Advertising and Google", through "12. Contact". The contact page points at
the GitHub issue tracker rather than an email address, with a "What to
include" list and a "Security" section. The blog's landscape footer also grew
a legal link row and the same consent box.

**Consent state** is a tiny module, `lib/consent.ts` (39 lines):

```ts
export const CONSENT_STORAGE_KEY = "webadb.online:consent";
export const CONSENT_EVENT = "webadb:consent";
export const OPEN_CONSENT_EVENT = "webadb:open-consent";
export type ConsentValue = "accepted" | "rejected";
```

The key is shared between the main app and the hexo blog on purpose — both are
served from `webadb.online` and both load the same GA4 property and PostHog
project. The blog footer's vanilla `<script>` writes the same key and hides the
banner; the React `ConsentManager` (133 lines) reads it, shows the banner when
the key is absent, and listens for `webadb:open-consent` so a "Cookie settings"
button in the tools footer can reopen it.

**Analytics loads lazily, after consent.** `SiteScripts` no longer emits the
gtag or PostHog snippets in `<head>`. It emits a Consent Mode default block
instead:

```js
window.dataLayer = window.dataLayer || [];
function gtag(){ dataLayer.push(arguments); }
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
  functionality_storage: 'granted',
  security_storage: 'granted',
});
```

When the visitor accepts, `loadAnalytics()` in `ConsentManager` sets a
`__webadbAnalyticsLoaded` guard, calls `gtag('consent', 'update', { ...granted })`,
then creates the gtag.js loader and the PostHog snippet as `<script>` tags
tagged `data-webadb-ga4="1"` / `data-webadb-posthog="1"`, so a double click
can't inject two. Rejecting after having accepted does not try to remove the
tags — it calls `window.location.reload()`, because a script that has already
run cannot be unloaded and a reload is the only state the user can trust.

**COEP is now scoped per route.** The main app at `/` still serves
`Cross-Origin-Embedder-Policy: require-corp` and
`Cross-Origin-Opener-Policy: same-origin`, because ya-webadb needs
`SharedArrayBuffer` and `crossOriginIsolated === true`. But `require-corp`
breaks any third-party iframe or script that doesn't send a CORP header, which
is exactly the class of request an ad or consent iframe makes. So `public/_headers`
gains explicit blocks for the content routes:

```
/tools/*
  Cross-Origin-Embedder-Policy: unsafe-none
  Cross-Origin-Opener-Policy: unsafe-none
  Cross-Origin-Resource-Policy: same-origin

/privacy/*
  Cross-Origin-Embedder-Policy: unsafe-none
  ...
```

repeated for `/terms/*`, `/cookies/*`, `/about/*` and `/contact/*`. These are
separate top-level documents with no SharedArrayBuffer dependency, so the
isolation is lost only where it was never used. Cloudflare Pages applies the
longest matching rule, so `/` keeps `require-corp` and the tool pages get
`unsafe-none`.

**Search and crawler details** moved with it. `public/robots.txt` dropped
`Disallow: /_next/` (the chunks are needed for Googlebot to render the page,
and the static HTML is complete but the CSS/JS matter for rendering and Core
Web Vitals) and dropped the two `Sitemap:` lines that pointed at `llms.txt`
and `llms-full.txt` — those are Markdown surfaces, not XML sitemaps, and
Search Console warns on them. `scripts/sitemap.ts` gained the five legal URLs
at priorities 0.3–0.5 with monthly/yearly change frequencies.

## What this means for webadb.online

The scrcpy pipeline has had working video and audio for a couple of weeks;
what it lacked was a home that a search engine could read and a presentation
mode that doesn't depend on the browser granting a fullscreen request. Both
exist now, in three languages, with HowTo and breadcrumb schema. The consent
gate and the COEP split are the precondition for ever putting ads on the site:
the app keeps its cross-origin isolation, the content pages stop asking
third-party iframes for CORP headers they don't send, and every analytics
request in the browser is behind an explicit accept. Upstream `ya-webadb` had
no commits in the window, and the Chrome Direct Sockets check was skipped
today because the weekly schedule is Monday's.
