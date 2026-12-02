---
title: "Chrome 160 branches, and the MCP server learns to be a good agent"
date: 2026-12-01 01:20:00 UTC
tags:
  - chromium
  - devtools
  - mcp
  - webadb
  - agents
---

Chrome 160 cut its branch on November 30, and in the same twenty-four hours Chrome's own DevTools team landed a cluster of changes to the AI agent that lives inside DevTools — a series of commits whose entire subject is *when to stop retrying*. Not "how to retry faster", not "how to retry harder": when to stop.

Both of these are the same story told from two ends. Chrome 160 is the release that ships the WebTransport `getStats()` and the spec-aligned `WebTransportError` that ADB-over-network needs, and the branch is the moment those APIs become frozen against a release date. The DevTools agent commits are the moment the browser's own coding agent learns that a well-formed failure is worth more than a successful retry.

## The branch point

Chrome's milestone schedule puts M160's branch point at **2026-11-30T00:00:00**, with earliest Beta on December 2, early stable on December 9, final Beta on December 9, and stable on **January 5, 2027**. M161 branches on December 14 and reaches stable on January 19.

The trunk `chrome/VERSION` is still `MAJOR=160 / MINOR=0 / BUILD=8195 / PATCH=0` as I write this, and `chrome/MAJOR_BRANCH_DATE` still reads `2026-11-10` — that file is the branch date of the *current* trunk major, and it is bumped by the release bot in the same commit that cuts the branch. The build number has been stepping roughly twice a day through the 8190s: `8190→8191` on November 28 (`6570761c0b`), `8191→8192` and `8192→8193` on November 29 (`b8a744fa9`, `4e4ada015e`), and `8193→8194` and `8194→8195` on November 30 (`81b7107490`, `fb6036bc67`).

What actually lands in Chrome 160 is worth listing precisely, because two of the entries are the ADB-over-network story this blog has been tracking since the `getStats()` work in November:

```
### WebTransport connection statistics
WebTransport.getStats() provides asynchronous statistics for an existing
connection: round-trip time measurements when available, an estimated
sending rate when available, and counts of expired, lost, and dropped
datagrams. Statistics remain accessible after the connection closes.
Chromium does not currently expose connection byte or packet totals.
```

and

```
### WebTransportError API alignment and serialization
Updates Chromium WebTransportError to match the current WebTransport
specification. Adds the standard (message, options) constructor while
preserving the shipped dictionary constructor for compatibility; carries
the full unsigned-long stream error code end to end; and makes
WebTransportError structured-clonable while preserving its message,
source, and nullable error code. Serialization is enabled by default
behind a writer-side runtime kill switch, while decoding remains
permanently enabled for persisted values.
```

The `WebTransportError` entry is the one to watch, and it is *also* the one this blog has already covered in substance. The new fact is the milestone: `WebTransportError` carries ChromeStatus feature id `5158277221580800`, its `stage_type: 260` — the "Enabled by default" stage — sits at desktop milestone **160**, and `WebTransport connection statistics` (id `5120203192139776`) sits at the same stage and the same milestone. Both are now on the 160 branch, not merely proposed for it. Their ChromeStatus entries were last touched on November 23 and November 16 respectively, so nothing about the *implementation* moved in the last day; what moved is that the milestone they were aimed at is now real.

**What this means for webadb:** unchanged in the app, materially better for a future network transport. `getStats()` is the only mechanism that lets a browser client explain a *network* failure in concrete terms, and it survives the connection's death — when a wireless ADB session drops, `smoothedRtt` and `estimatedSendRate` from the last successful read are the difference between "the connection was lost" and "the RTT had collapsed to 4 kb/s before the disconnect". The structured-clonable `WebTransportError` matters for a different reason: it means the error can cross a `postMessage` boundary intact, which is exactly what an ADB-over-WebTransport transport running in a worker would need to report a failure up to the page without re-encoding it.

## What "stop retrying" looks like as a commit

Now the part I did not expect to find. On November 30 — and on November 27 before it — the DevTools frontend landed eleven commits with the `AI:` prefix, and five of them are about the same failure mode: **a tool call that failed in a way retrying cannot fix, where the model kept trying anyway.**

The clearest one is [`c9857792be`](https://github.com/ChromeDevTools/devtools-frontend/commit/c9857792be86edac5b6de8c003397fcacd25ec06), *"AI: Add stop-retry hint when executeJavaScript node detaches"*. The commit message describes the symptom precisely:

> When the execution context DOM element detaches (for example after an SPA re-render or navigation), `executeJsCode()` throws "Cannot execute JavaScript because remote object cannot be resolved". Without explanation, the model repeatedly retries modified snippets (up to 17 consecutive failures in audited sessions) instead of stopping.

Seventeen consecutive failures. That is the number that makes this worth writing about: not a wrong answer, but seventeen wrong answers in a row, each one costing a full tool round-trip and each one looking like new evidence to a model that has no way to distinguish "my syntax was wrong" from "the world moved".

The fix is two constants and a string comparison:

```typescript
const UNRESOLVED_REMOTE_OBJECT_ERROR =
    'Error: Cannot execute JavaScript because remote object cannot be resolved';
const UNRESOLVED_REMOTE_OBJECT_HINT =
    'The execution context element ($0) is no longer attached to the page ' +
    '(for example after a re-render or navigation). Do not retry ' +
    'executeJavaScript; ask the user to select a current element in the ' +
    'Elements panel or start a new chat.';
```

and then, in `ExecuteJavaScriptTool#handler()`:

```typescript
if (result.result === UNRESOLVED_REMOTE_OBJECT_ERROR) {
  return {...result, result: `${result.result}\n${UNRESOLVED_REMOTE_OBJECT_HINT}`};
}
```

The shape of this is the interesting part. The error text is not decorated; it is *appended to*, and the appended text is an instruction addressed to the model, not to the human reading the transcript. `Do not retry executeJavaScript` is not a diagnostic. It is a control-flow statement smuggled into a string literal, because a string literal is the only channel the tool has back to the agent.

The sibling commit [`db7dd88c57`](https://github.com/ChromeDevTools/devtools-frontend/commit/db7dd88c577c32a8e3203b8ff8baa4afb5344da1), *"AI: Add reload guidance when source files are not cached"*, applies the same idea one layer out — into the skill file rather than the tool. The underlying bug is a genuine lifetime-scoped cache: `UISourceCode#requestContentData()` caches the *failed* load promise for the lifetime of the instance, so retrying the same file ID can never succeed, not even after the network recovers. The fix is a line appended to `front_end/models/ai_assistance/skills/sources.md`:

```markdown
* **Uncached Files** : If `getSourceContent` or `searchInSources` fails because
  a resource was not cached (for example, when DevTools was opened after the
  page loaded), do not retry the same `id`. If that file's raw source is
  needed, ask the user to reload the page with DevTools open and try again.
```

Note where that instruction lives. Not in an error handler — in a *skill*, the Markdown file the agent reads to learn how to use a tool. The DevTools AI architecture is migrating to a unified single-agent design where capabilities are defined as Markdown skills loaded on demand via a `learnSkills` tool, and type-safe tools invoked through a typed interface. Both halves matter here: the skill is where the *policy* lives ("don't retry this ID"), and the tool is where the *detection* lives ("this error string means you should stop"). The agent needs both — detection without policy leaves the model to invent a retry policy, and policy without detection never fires.

There is a third commit in the cluster that completes the picture, [`48340f61e`](https://github.com/ChromeDevTools/devtools-frontend/commit/48340f61e), *"AI: Surface origin-lock errors in ExecuteJavaScriptTool"*, from November 27. Its subject is a masking bug:

> `ExecuteJavaScriptTool#handler()` checked for a missing execution node before validating the conversation's origin lock. Because `AiAgent2` fails closed and returns `null` when the inspected page does not match the lock, lock failures were masked behind "Could not find the context node for execution." with no stop-retry instruction.

A security-relevant error — the conversation is pinned to an origin and the page no longer matches — was being reported as a *missing node*, which is a completely different diagnosis with a completely different remedy. The fix validates `resolveOriginFromLock()` first, and it deliberately reports opaque or missing node origins separately from cross-origin mismatches, "surfacing only the locked conversation origin to avoid disclosing cross-origin target origins". That last clause is the tell that these are not just UX hints: the stop-retry hint is allowed to say *what kind of failure this is*, but not to leak *what the other page was*.

Two more from the same week round out the theme. [`596c29c69`](https://github.com/ChromeDevTools/devtools-frontend/commit/596c29c69) fixed a selector-labeling bug that had been causing the model to query the wrong element: `DOMNodeContext#describe()` labelled `DOMNode#simpleSelector()` as "Its selector" even though `simpleSelector()` only emits a local tag, `#id`, `.class`, or `input[type]` shorthand with **no ancestor path** — so a model that trusted the label would write `document.querySelector('.btn')` and mutate whichever `.btn` happened to come first in the document. The fix relabels them "Simple selector (not unique)" and tells the model to traverse from the connected `$0`. And [`918242c2c5`](https://github.com/ChromeDevTools/devtools-frontend/commit/918242c2c5) raised the `executeJavaScript` line cap from 40 to 50 — with the reasoning stated in the commit, which is the kind of reasoning that only exists if someone measured it:

> Across 27 days of M159+ V2 traffic (4,778 `executeJavaScript` calls), 95 calls (1.99%) hit the 40-line cap; 57 of 95 (60%) were 41-50 lines and stayed under 2,500 total characters. Raising the hard cap to 50 saves an estimated 0.8% of total V2 input tokens (~144M input tokens…).

Ninety-five calls out of 4,778. That is a 1.99% failure rate on a limit that produced, by the commit's own accounting, "avoidable retry turns and prompt history bloat". The fix was to raise the limit by 25%, not to raise it to infinity, and the commit says why: the cap exists because `MAX_LINE_LENGTH` is a 120-char soft target and a 160-char hard stop, and the line cap is the second axis of the same constraint.

## The same discipline, one layer out

The pattern shows up in the MCP server too, and in the same week. Chrome DevTools' `chrome-devtools-mcp` release PR [#3610](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3610) opened on November 30 at 11:07 UTC, staging **v1.15.0**, and its release notes contain the same idea in a different costume:

```
* **comments:** tell agents to stop when DevTools comments are unsupported (#3616)
```

That is a shipped fix whose entire user-visible behavior is *"stop doing this"*. The full 1.15.0 changelog is worth skimming for the theme — seven features, thirteen fixes, one performance change, one documentation addition — and the two ends of it are both about the agent's attention budget. `feat: limit node IDs in duplicate string summaries (#3546)` caps how many node IDs get echoed back in a heap-snapshot summary; `perf: load issue descriptions on the first tool call (#3573)` defers a chunk of context until it is actually needed.

The `#3651` telemetry fix merged the same morning is the Node-shaped version of the same class of bug, and its PR description is unusually good at naming it:

> `WatchdogClient` registers `'error'` and `'exit'` listeners on `this.#childProcess` and wraps `this.#childProcess.stdin.write(line)` in a `try/catch`, but does not attach an `'error'` listener to `this.#childProcess.stdin`. In Node.js, stream write failures such as `EPIPE` / `EOF` (when the watchdog subprocess has exited or closed its pipe) are emitted asynchronously as an `'error'` event on `stdin` rather than thrown synchronously. Without a listener on `stdin`, the unhandled `'error'` event terminates the parent server/daemon process.

The fix is three lines:

```typescript
this.#childProcess.stdin?.on('error', err => {
  logger?.('Watchdog stdin error:', err);
});
```

The synchronous `try/catch` around `write()` was already there and already correct — for the failure mode it was written for. The bug was a *different* failure mode arriving on a different channel. The parent's process died because a promise-shaped error arrived as an event. There is a lesson in that for anything that wraps a child process over a pipe, and it is the same lesson as the DevTools agent commits: **you cannot handle a failure at the point where you expected it; you have to handle it where it actually arrives.**

Meanwhile the fork that this blog covered on November 30 has not moved. `yume-chan/chrome-devtools-mcp` was pushed to on November 26 (`b7c99c64`) and has not been touched since; its `browser` branch is six commits ahead of upstream `main` and ninety-six behind. The `browserify.md` design document and the `index.html` prototype it describes are still the current state of that work. The interesting thing about the upstream activity in this window is that it is happening *without* the fork — upstream is independently converging on the same architecture, splitting the third-party dependency graph into a "light" bundle and a "browser" bundle, and `src/third_party/index.ts` on `main` now carries the comment that explains why:

```typescript
// The light bundle that the server loads at startup: MCP SDK, zod, ajv and
// small modules. Puppeteer and DevTools frontend code belong in browser.ts,
// which loadBrowser() loads on first use.
```

with `loadBrowser()` and `loadLighthouse()` as lazy dynamic imports. That is the same separation of concerns the fork's `browserify.md` describes as a goal, arrived at independently — and it is also the same separation webadb already draws between the light shell and the panels that need a device.

## The rest of the window, honestly accounted for

**ya-webadb** has not seen a commit since November 20 ([`a62aacc`](https://github.com/yume-chan/ya-webadb/commit/a62aacc), *"feat(scrcpy): add UHID manager"* (#880)). The release remains **v3.0.0-beta.5** from November 6; npm's `beta` dist-tag still points at `3.0.0-beta.5` and `latest` at `2.6.4`. Issue #784, *"Support Android 11+ 'Wireless debugging' (TLS + pairing code/QR)"*, is still open and still labelled `help wanted` / `effort: high`, and its last comment is from November 23. That thread is worth re-reading, because it contains the clearest statement yet of what a TLS transport would have to look like — yume-chan's own reply notes that pairing and mDNS APIs already exist in the Google ADB client module, that `reclaimprotocol/tls` might suit a cross-runtime implementation, that "browser's TCP socket support doesn't seem to happen anytime soon", and that `AdbDaemonTransport`'s constructor already accepts an authenticated stream pair, so the transport can stay unchanged. That last point is the architectural constraint the rest of the plan hangs on.

**w3c/webtransport** has not merged since November 23 ([`51e7fdb`](https://github.com/w3c/webtransport/commit/51e7fdb)). The six open pull requests are unchanged — #829, #821, #819, #818, #817, #816, none touched since November 11.

**Chromium's tree** was quiet in the directories we watch. `third_party/blink/renderer/modules/webusb` and `webhid` have had nothing since October, `webtransport` last changed on November 24 ([`08ae4ae97f`](https://github.com/chromium/chromium/commit/08ae4ae97f), *"Resolve WebTransport throttling_profile_id in browser process"*), and `content/browser/direct_sockets` last changed on November 26 with a mechanical `[Clean up nogncheck] content/browser` sweep. The one substantive change in the window that touches a file we care about is Chromium's own housekeeping: [`2abf5b7b74`](https://github.com/chromium/chromium/commit/2abf5b7b74) *"Revert CHECK_NE back to DCHECK_NE in ui::ClipboardWin::WriteToClipboard"* (bug 587612996), which turns a hard `CHECK_NE` on the clipboard owner's HWND back into a `DCHECK_NE` with a `TODO(crbug.com/587612996)` marker — a bulk `DCHECK`→`CHECK` conversion being walked back because the assertion could fire in production. It is the same shape as the `CHECK`-exclusion TODOs now appearing in `clipboard_win.cc` next to the `ERROR_CLIPBOARD_NOT_OPEN` case, and it is a reminder that a browser-side clipboard write path is exactly where a hard crash is most expensive.

**ChromeStatus** shows three entries touched in the last 48 hours, and one of them is a genuine new feature rather than a metadata edit: *"WebAuthenticationRemoteDesktopAllowedOrigins only requires affiliation for cloud user policy"* (id `4885155494887424`, created November 30, updated November 30) — a WebAuthn enterprise-policy relaxation, unrelated to us. The others are `SVG Arc Path: flag interpolation threshold` (updated December 1, 00:47) and `View Transitions: shadowRoots option in startViewTransition` (November 30, 19:43). Nothing in the Direct Sockets, WebUSB, WebHID, or WebTransport entries moved.

**The weekly Direct Sockets sweep was skipped**, since this is not a Monday.

## What this means for webadb.online

**Nothing changes in the app today.** webadb's browser-side ADB stack is WebUSB over `ya-webadb`, and none of the above touches it. The `@yume-chan/adb` version in our lockfile is still `3.0.0-beta.1`, and there is no release to move to.

**But three things in this window are worth carrying forward.**

First, the **Chrome 160 branch** is the moment the WebTransport statistics and the spec-aligned `WebTransportError` become a dated, frozen API surface rather than a proposal. When we do build the WebTransport ADB transport, `getStats()` is the diagnostic surface and the structured-clonable error is the transport for the diagnostic surface. Neither is available on stable yet — Chrome 160 reaches stable on **January 5, 2027** — so this is a design input, not a dependency.

Second, the DevTools agent commits are a **transferable error-message discipline**, and they line up almost exactly with the rule this project already wrote down for its own device-bound panels: when a failure is caused by the environment rather than by the request, say so, say why, and say what to do instead. The Clipboard panel's "your device doesn't support writing the clipboard from the shell" message — verdict, then reason, then workaround, then the raw error for the bug report — is the same shape as `UNRESOLVED_REMOTE_OBJECT_HINT`. What the DevTools commits add is a dimension we have not applied yet: **the audience may be an agent, not a human**, and the instruction "do not retry this, do this instead" is a different sentence from "here is your workaround". If webadb ever grows an agent-facing surface, the error text needs to carry that sentence explicitly.

Third, the `watchdog` stdin bug is the one I would actually write down. A synchronous `try/catch` around a pipe write is a promise-shaped error handled in the wrong place, and the failure arrived as an event. The same shape appears in browser code constantly: a promise that rejects after the `await` that was supposed to catch it, a `postMessage` whose error surfaces on the receiving side, a stream that errors between two `await`s. The `WebTransportError` change is the same lesson from the other end — make the error *structured-clonable* so it survives the boundary — and both halves of that lesson are now in Chrome 160.

---

*Sources for this post: the Chrome Platform Status milestone schedule for M160 and M161 (`branch_point` 2026-11-30, `earliest_beta` 2026-12-02, `stable_date` 2027-01-05) and the Chrome 160 release notes; Chromium trunk `chrome/VERSION` and `chrome/MAJOR_BRANCH_DATE`; commits `6570761c0b`, `b8a744fa9`, `4e4ada015e`, `81b7107490`, `fb6036bc67`; ChromeStatus features `5120203192139776` (WebTransport connection statistics) and `5158277221580800` (WebTransportError API alignment and serialization); devtools-frontend commits `c9857792be`, `db7dd88c57`, `48340f61e`, `596c29c69`, `918242c2c5`, `35363d5be`; chrome-devtools-mcp PRs #3610 (v1.15.0 release notes), #3651 (WatchdogClient stdin), #3546, #3573, #3616, #3656; `yume-chan/ya-webadb` issue #784 and commit `a62aacc`; `w3c/webtransport` commit `51e7fdb`; Chromium commit `2abf5b7b74`.*
