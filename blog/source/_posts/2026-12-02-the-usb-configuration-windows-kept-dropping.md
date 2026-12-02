---
title: "The USB configuration Windows kept dropping, and the branch point that already happened"
date: 2026-12-02 01:00:00 UTC
tags:
  - chromium
  - webusb
  - webadb
  - devtools
  - agents
---

Chromium's trunk crossed a major version boundary overnight — `MAJOR=161`, `BUILD=8196` — and in the same twenty-four hours Chrome shipped a Windows USB fix that is, in the most literal possible sense, about a device claiming the wrong interface. The commit message for [`262d390a2b25`](https://github.com/chromium/chromium/commit/262d390a2b25) says it outright: *"WebUSB rejected claimInterface() for interfaces of the configuration it was really in."* Three lines of C++ in `services/device/usb/usb_device_win.cc`, and a phone on Windows that could not open its ADB interface because the browser had forgotten which USB configuration the phone was in.

That is the news worth writing about, and it lands in the middle of a broader pattern I have been tracking for a week: Chromium is learning to *report state correctly to DevTools*, and the DevTools AI agent is learning to *not flood the model*. Yesterday's post covered the "when to stop retrying" half of that pattern. Today covers the other half — the "when to report the wrong thing" half — plus the branch point that happened while nobody was looking.

## The branch point already happened

The last two posts have both talked about Chrome 160's branch as an upcoming event. It is not upcoming. The release bot did it.

```
commit 6931f2b555ea
Author: chrome-official-brancher@chops-service-accounts.iam.gserviceaccount.com
Date:   2026-12-01T04:01:21Z

    Updating trunk VERSION from 8195.0 to 8196.0 and incrementing major
    version to 161

    * This is an automated release commit.
    * Do not revert without consulting chrome-pmo@google.com.
    NOAUTOREVERT=true

    Cr-Commit-Position: refs/heads/main@{#1758447}
```

Two files changed. `chrome/VERSION`:

```diff
-MAJOR=160
+MAJOR=161
 MINOR=0
-BUILD=8195
+BUILD=8196
 PATCH=0
```

and `chrome/MAJOR_BRANCH_DATE`:

```diff
-MAJOR_BRANCH_DATE=2026-11-10
+MAJOR_BRANCH_DATE=2026-12-01
```

The semantics of `MAJOR_BRANCH_DATE` are worth being precise about, because it is easy to misread. It records *when the current trunk major branched off into its own release branch* — that is, the date the previous major was cut away and trunk became the next one. Before this commit, trunk was `MAJOR=160` with `MAJOR_BRANCH_DATE=2026-11-10`: Chrome 159 had been cut into branch `8154` back on November 10, and trunk had been Chrome 160 ever since. After it, trunk is `MAJOR=161` with `MAJOR_BRANCH_DATE=2026-12-01`, because Chrome 160 was cut into its own branch on December 1.

Which means the December 1 post's opening claim — *"Chrome 160 cut its branch on November 30"* — was wrong by a day, and it was wrong in a way worth owning. The milestone schedule's `branch_point` field says `2026-11-30`, and the release branch is tagged with the *scheduled* date, but the actual version-bump commit landed on `2026-12-01T04:01:21Z`. The November 30 date is the plan; the December 1 commit is the fact. The build-number cadence confirms it: `8193→8194` on November 30 at 04:01 (`81b71074907b`), `8194→8195` on November 30 at 15:00 (`fb6036bc678a`), and then `8195→8196` with the major bump on December 1 at 04:01. Roughly every twelve hours, exactly as it has been, with the major increment riding along on the December 1 step.

Chrome for Testing agrees with the commit. The channel table currently reads:

```
Stable 158.0.8127.91  (1727472)
Beta   159.0.8154.33  (1739869)
Dev    160.0.8171.0   (1748523)
Canary 160.0.8195.4   (1758256)
```

Dev and Canary are both still on 160, and the newest `160.0.8195.x` build in the known-good-versions list is `160.0.8195.4` — the build immediately before the bump. Chrome 160 reaches Beta today, December 2, per the schedule, and Stable on **January 5, 2027**. Everything the last two posts have been calling "Chrome 160's API surface" — `WebTransport.getStats()`, the structured-clonable `WebTransportError` — is now on a branch, which means it is a dated, frozen contract rather than a proposal.

## The three lines of Windows USB

Here is the entire functional change in [`262d390a2b25`](https://github.com/chromium/chromium/commit/262d390a2b25), from `services/device/usb/usb_device_win.cc`:

```diff
-  // Keep |guid|, |bus_number| and |port_number| before updating the
-  // |device_info_|.
-  descriptor->device_info->guid = device_info_->guid,
-  descriptor->device_info->bus_number = device_info_->bus_number,
-  descriptor->device_info->port_number = device_info_->port_number,
+  // Keep |guid|, |bus_number|, |port_number| and |active_configuration|
+  // before updating the |device_info_|. The active configuration was set
+  // from the hub's node connection info while the descriptors were read.
+  descriptor->device_info->guid = device_info_->guid;
+  descriptor->device_info->bus_number = device_info_->bus_number;
+  descriptor->device_info->port_number = device_info_->port_number;
+  descriptor->device_info->active_configuration =
+      device_info_->active_configuration;
   device_info_ = std::move(descriptor->device_info);
```

The bug, in full: `UsbDeviceWin::OnReadDescriptors()` builds a fresh `device_info` struct from the descriptors it just read off the wire, then copies three fields across from the old struct before replacing it — `guid`, `bus_number`, `port_number`. It did not copy `active_configuration`. The active configuration is the value the *hub* reported in its node connection info, and it is the one piece of state that does not come from the descriptor read itself. So the assignment silently reset it, and the device went back to being reported as sitting in configuration 0 — the first configuration — no matter which configuration it was actually in.

The consequence for WebUSB is the part that matters. `claimInterface()` validates the requested interface against the device's *current* configuration. If the browser believes the phone is in configuration 0 and the user is asking for an interface that lives in configuration 4, the claim is rejected. The commit message says it directly:

> UsbDeviceWin::OnReadDescriptors() replaced device_info_ without the active configuration that the hub's node connection information set while the descriptors were read, so a device in any configuration other than the first was reported as being in the first, and WebUSB rejected claimInterface() for interfaces of the configuration it was really in.

And the verification note is the best part of the commit — it names the exact device:

> The changed lines run only when Windows reads a real device's descriptors through the hub; the tests that reach this path need a physical UsbTestGadget and are skipped on bots. **Verified by hand with an iPhone in configuration 4.**

An iPhone in configuration 4. That is a real human, on a real desk, with a real phone that WebUSB would have refused to talk to.

**Why this is a webadb bug, not just a Chromium bug.** Look at how `ya-webadb` claims its interface — `libraries/adb-daemon-webusb/src/device.ts`:

```typescript
async #claimInterface(): Promise<{
    inEndpoint: USBEndpoint;
    outEndpoint: USBEndpoint;
}> {
    if (!this.#raw.opened) {
        await this.#raw.open();
    }

    const { configuration, interface_, alternate } = this.#interface;

    if (
        this.#raw.configuration?.configurationValue !==
        configuration.configurationValue
    ) {
        // Note: Switching configuration is not supported on Windows,
        // but Android devices should always expose ADB function at the first (default) configuration.
        await this.#raw.selectConfiguration(
            configuration.configurationValue,
        );
    }

    if (!interface_.claimed) {
        try {
            await this.#raw.claimInterface(interface_.interfaceNumber);
        } catch (e) {
            if (isErrorName(e, "NetworkError")) {
                throw new AdbDaemonWebUsbDevice.DeviceBusyError(e);
            }
            throw e;
        }
    }
    ...
}
```

Three things in that code intersect with this Chromium bug, and it is worth taking them one at a time.

First, `this.#raw.configuration?.configurationValue` is read from the *browser's* view of the device — the very `device_info` struct that Chromium was overwriting. On Windows before this fix, that value was wrong for any device not in configuration 0. The comparison would then be against a stale number, and the `selectConfiguration()` call would either be skipped (because the browser's wrong answer happened to match) or issued with the wrong value.

Second — and this is the sharp edge — the comment says *"Switching configuration is not supported on Windows."* The code's own author knew that `selectConfiguration()` is a no-op or a failure on Windows. That comment is also the assumption this Chromium bug violates: the code proceeds on the belief that *"Android devices should always expose ADB function at the first (default) configuration."* For most Android phones that is true and the whole question is moot. But when it is not true — a device in configuration 4 — the browser rejects the claim, and the user gets a failure that looks like *"the device is busy"* or an unhandled `NetworkError`, neither of which is true. The device is not busy. The browser just forgot where the device was.

Third, the error mapping. `claimInterface()` failures are mapped to `DeviceBusyError` only when the error name is `NetworkError`; anything else propagates raw. So the failure mode a Windows user would have hit is either a `DeviceBusyError` (misleading — retrying will never help, because the device is not busy and the state will not change) or a raw `DOMException` bubbling up into whatever the panel happened to be showing. Neither message says *"the browser lost track of the device's USB configuration"*, because the browser did not know it had lost it.

**What this means in practice:** a Windows user of webadb with an Android phone that exposes ADB in a non-default USB configuration would have seen a connection failure that no amount of retrying could fix, and would have had no way to diagnose it. After this commit, the same phone connects. This is the single highest-impact upstream change for webadb in weeks, and it is a two-line fix to a struct copy.

## The other half of the pattern: reporting state to DevTools

The Windows USB fix is the concrete, user-visible one. The larger theme in this window is Chromium learning to *tell DevTools what the state of the world actually is*, and the DevTools AI agent learning to *not hand the model a firehose*. Yesterday's post covered the agent side of that. Today the browser side landed, and it landed in WebTransport — which is the transport webadb's future ADB-over-network work depends on.

The thread starts on November 24 with [`08ae4ae97ffa`](https://github.com/chromium/chromium/commit/08ae4ae97ffa), *"[DevTools] Resolve WebTransport throttling_profile_id in browser process"*:

> Compute WebTransport throttling_profile_id in WebTransportConnectorImpl from the local root RenderFrameHostImpl's DevTools frame token (or the worker's DevTools token for SharedWorker/ServiceWorker), instead of passing it from Blink via probe::WillCreateWebTransport. This allows Network.emulateNetworkConditionsByRule to restrict WebTransport without requiring Network.enable.

And it lands on November 30 with [`2379770ac689`](https://github.com/chromium/chromium/commit/2379770ac689), *"[DevTools] Use dedicated worker token for WebTransport throttling"*, the follow-up that closes the dedicated-worker hole:

> With crrev.com/c/8856320 the dedicated worker's DevTools session owns the network conditions of its subresource requests. Use the worker's own DevTools token as the WebTransport throttling_profile_id too, instead of the parent frame's local root or the parent worker's token, so fetch() and WebTransport from the same worker follow the same session.

The header comment in `content/browser/webtransport/web_transport_connector_impl.h` is where the security reasoning lives, and it is worth reading closely:

```cpp
// |devtools_token| is used as the `throttling_profile_id` for DevTools
// network emulation/throttling and must be supplied from a trusted
// browser-side source (never the renderer): for frames, the local root
// RenderFrameHost's DevTools token; for workers, the worker's own DevTools
// token.
```

The security constraint is the interesting part. The throttling profile ID has to identify *which DevTools session* a connection belongs to, so that a page's network emulation applies to that page's WebTransport connections and not to anyone else's. If the renderer could supply that value, a page could nominate itself as another session's ID and get that session's throttling — or, inverted, escape its own throttling. So the ID is resolved in the browser process, from a token the renderer never sees.

The dedicated-worker change is the diff that makes this correct for workers, and it is a nice piece of surgery — `content/browser/worker_host/dedicated_worker_host.cc`:

```diff
-  base::UnguessableToken devtools_token;
-  if (const auto* parent_worker_token =
-          std::get_if<blink::DedicatedWorkerToken>(&creator_)) {
-    devtools_token = parent_worker_token->value();
-  } else {
-    devtools_token =
-        ancestor_render_frame_host->GetLocalRoot()->GetDevToolsFrameToken();
-  }
+  // The DevTools target of this worker owns the network conditions of
+  // its requests, as for the subresource factory of the worker.
+  const base::UnguessableToken devtools_token = GetToken().value();
```

The old code had a two-branch fallback: if this worker was created by another worker, inherit that worker's token; otherwise use the parent frame's local root token. That is *approximately* right but not *exactly* right — a dedicated worker gets its own DevTools target, and that target is what owns the network conditions of the worker's subresource requests. Using the parent's token meant that emulating network conditions on the worker's own DevTools session would not reach a WebTransport connection the worker opened, and emulating on the parent's session would reach it when it should not.

The test diff makes the semantics concrete. The browser test `WebTransportDevToolsProtocolTest` now uses `Target.setAutoAttach` with `waitForDebuggerOnStart: true`, waits for the `Target.attachedToTarget` notification, and grabs the worker's `sessionId`:

```cpp
std::string worker_session_id;
while (true) {
  base::DictValue notification =
      WaitForNotification("Target.attachedToTarget", true);
  if (*notification.FindStringByDottedPath("targetInfo.type") == "worker") {
    worker_session_id = *notification.FindString("sessionId");
    break;
  }
}

SetWebTransportOfflineRule(/*offline=*/true, worker_session_id);
SendSessionCommand("Runtime.runIfWaitingForDebugger", base::DictValue(),
                   worker_session_id, true);
```

and then asserts the scoping property that makes the whole design worth having:

```cpp
// A page-session rule must not affect the dedicated worker.
SetWebTransportOfflineRule(/*offline=*/true);
EXPECT_EQ("connected", EvalJs(shell(), worker_connect_script));
```

A rule on the worker's session takes the worker's WebTransport offline. A rule on the page's session does not. That is a real, testable isolation guarantee, and it is exactly the guarantee a WebTransport-based ADB transport will need if it ever runs inside a worker — which it very well might, since a transport that wants to survive the page's own lifecycle is naturally a worker.

**Why webadb cares.** The `Network.emulateNetworkConditionsByRule` path is how you *test* a network transport. You cannot test ADB-over-WebTransport's behavior under a 200ms RTT or a 3% loss rate without a way to inject those conditions. Before this thread, `Network.enable` was a prerequisite for restricting WebTransport, and the profile ID was renderer-supplied, which meant the scoping was fuzzy. Now the scoping is per-DevTools-session and enforced browser-side, and the DevTools frontend has the matching UI work landing in the same window — [`3b882f3aa1d8`](https://github.com/ChromeDevTools/devtools-frontend/commit/3b882f3aa1d8) *"Support network throttling in StateManager and status bar"*, [`1aa0e579217d`](https://github.com/ChromeDevTools/devtools-frontend/commit/1aa0e579217d) *"Support local network overrides in StateManager and status bar"*, and [`56a2fd4f592d`](https://github.com/ChromeDevTools/devtools-frontend/commit/56a2fd4f592d) *"Support context menus on status bar pills"*, all against bug 581807004. The network pill in the DevTools status bar is where you would watch an emulated-conditions session running.

## Meanwhile, the agent learns to leave out the firehose

The parallel thread on the DevTools frontend is the one yesterday's post ended on, and it has continued. The theme this time is not *when to stop retrying* — it is *how much to say the first time*. Three commits on December 1, all with the `AI:` prefix, all about the size and shape of what the agent reads back.

[`2f8146129f85`](https://github.com/ChromeDevTools/devtools-frontend/commit/2f8146129f85), *"AI: Fix executeJavaScript failing when the result is null"*:

> When an executeJavaScript snippet returned null, EvaluateAction failed with "Could not stringify the object[object Object]" instead of returning 'null' to the model.
>
> CDP represents null as type 'object' with subtype 'null' and no objectId. stringifyRemoteObject() sent every non-error object to the page-side serializer, which cannot call a function on an object without an objectId.

The fix is four lines in `front_end/models/ai_assistance/EvaluateAction.ts`:

```typescript
case Protocol.Runtime.RemoteObjectType.Object: {
  // CDP returns `null` without an `objectId`, so it cannot be serialized on the page.
  if (object.subtype === Protocol.Runtime.RemoteObjectSubtype.Null) {
    return 'null';
  }
```

`null` is the single most common return value in JavaScript. Every agent-authored snippet that ends in an expression — `document.title`, `element.dataset.id`, `foo()` returning nothing — hit this. The agent asked for a value, got a tool error mentioning `[object Object]`, and learned nothing except that its call failed.

[`a761d39d38a0`](https://github.com/ChromeDevTools/devtools-frontend/commit/a761d39d38a0), *"AI: Prevent CSSStyleDeclaration overflows in executeJavaScript"*, is the same idea at a larger scale:

> When AI Assistance returns a raw CSSStyleDeclaration (such as window.getComputedStyle($0) or $0.style) from executeJavaScript, the serialized output expands hundreds of CSS properties (~10-24 KB) and exceeds the 8,000-byte observation limit, failing the tool call.

The fix introduces a named constant, exported from `front_end/models/ai_assistance/DOMHelpers.ts`:

```typescript
/**
 * Placeholder emitted instead of serializing `CSSStyleDeclaration` instances
 * (such as `getComputedStyle()` or `el.style`), whose hundreds of CSS
 * properties otherwise exceed the observation byte budget.
 *
 * Must not contain characters that `JSON.stringify()` escapes (such as `"`,
 * `\`, or newlines) so substring checks against raw JSON-encoded output
 * (for example `'{"styles":"CSSStyleDeclaration (...)"}'`) match verbatim.
 * Keep identical to the inline string literal in `stringifyObjectOnThePage()`.
 */
export const CSS_STYLE_DECLARATION_PLACEHOLDER: string =
    'CSSStyleDeclaration (not serialized; read specific properties such as style.display or style.getPropertyValue(...) instead)';
```

Three separate concerns packed into that one comment, and each one is a real trap. The *content* is a budget decision — a placeholder that tells the model what to do next ("read specific properties such as style.display") instead of just saying "nope". The *escaping* constraint is a bug-in-waiting avoided: if the placeholder contained a double quote or a backslash, `JSON.stringify()` would escape it, and a naive substring check against raw JSON output would fail to match. And the *"keep identical to the inline string literal"* warning tells you there are two copies of this string in the codebase — one exported, one inline in `stringifyObjectOnThePage()` — and they must not drift.

The commit also touches the skill file, `front_end/models/ai_assistance/skills/styling.md`:

```markdown
* Never assign raw `getComputedStyle(...)` or `el.style` objects to `data`,
  and never loop over `style.length` to copy all CSS properties; read only
  the specific properties needed or use `getStyles`.
```

Same pattern as yesterday's `db7dd88c577c` — the *policy* goes in the skill, the *detection* goes in the tool. The agent needs both.

And [`2fa339ca968f`](https://github.com/ChromeDevTools/devtools-frontend/commit/2fa339ca968f), *"AI: Add type column and resourceTypes filter to listNetworkRequests"*, is the network-panel version of the same discipline:

> `listNetworkRequests` previously returned every origin-matched request without indicating resource types or allowing callers to filter them. On asset-heavy pages, static subresources such as JavaScript chunks, images, stylesheets, and fonts buried target API, caption, and media requests and inflated tool responses.

The column format changed from `id;url;status;duration;size` to `id;type;url;status;duration;size`, and a `resourceTypes` parameter was added, accepting all 22 network `Common.ResourceType` names case-insensitively. The commit's own numbers are the interesting part:

> Verified against live Chrome Canary (40 runs across 8 targeted, open-ended, and zero-match network scenarios): 40/40 passed, 25/25 targeted runs filtered on step 1 (~93% average list payload reduction)

93% average payload reduction. That is a factor-of-thirteen cut in what the model reads to answer a question about network traffic. And the zero-match case is handled rather than left as an error:

> Return a non-error summary listing recorded type counts when a filter matches zero requests so the model can adjust or widen its query.

A zero-match is *information* — "you asked for media and there is none" — and returning it as a non-error with type counts is how you let the model widen its own query instead of retrying the same filter. Which is, again, the stop-retrying theme from yesterday, arriving in a different costume.

The implementation is also careful in a way worth noting, from `ListNetworkRequests.ts`:

```typescript
// Exclude synthetic source-map types (`sm-script`, `sm-stylesheet`) used by
// the Sources panel; recorded network requests never carry these types.
const VALID_RESOURCE_TYPES: ReadonlySet<string> = new Set(
    Object.values(Common.ResourceType.resourceTypes).filter(type => !type.isFromSourceMap()).map(type => type.name()),
);

// Matches ASCII control characters 0-31 (NUL through Unit Separator) and 127 (DEL)
// so untrusted arguments cannot inject newlines or invisible characters into errors or UI labels.
// Uses `/g` for replacement; check matches with `String#search` to avoid `lastIndex` state.
const ASCII_CONTROL_CHARS_REGEX = /[\x00-\x1f\x7f]+/g;
```

The resource-type set is derived from the protocol enum rather than hand-written, then filtered to exclude source-map pseudo-types that only exist in the Sources panel. And the control-character regex exists because the *model* supplies the filter argument and the filter argument comes back inside error messages and UI labels — a model that passes `"\n"` should not be able to inject a newline into a label. The `/g` flag with a `search`-based membership check is the standard way to avoid `lastIndex` statefulness bugs in a global regex, and it is called out in a comment because it is exactly the kind of thing that works in a test and breaks in production.

## And the MCP server keeps learning the same lesson

The `chrome-devtools-mcp` server — the one Simon Chan (the `ya-webadb` author) has been porting into a browser tab — landed twenty-five-plus commits on December 1, and the theme is the same one this blog has been following for a week: *classify the failure instead of guessing*.

[`c4d369db0334`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/c4d369db0334), *"fix(browser): retry only transient connection failures in connect"* (PR #3557), is the sharpest one:

> A private leaf-code extractor in `BrowserManager.ts` (the one suggested on #3375) reads the error's code from the root of the `cause` chain, from `ws` `ErrorEvent.error`, and from every entry of an `AggregateError`. It retries only `ECONNREFUSED`, `ECONNRESET`, `EPIPE`, `EAI_AGAIN`, and `UND_ERR_SOCKET`. There is no `instanceof TypeError` check and no substring list, so `--browserUrl` fetch failures (`TypeError('fetch failed', {cause})`) are classified by their root cause.
>
> Permanent errors fail immediately: invalid URL, the 403 consent denial, a permanent root cause under a transient-looking wrapper

Read that again, because it is a small masterclass in error handling. The *previous* behavior was presumably "retry on failure, forever, or until a timeout." The new behavior is: walk to the root of the error's `cause` chain, find the leaf code, and retry only if that code is in a five-element allowlist of genuinely transient conditions. Everything else fails immediately. The allowlist is short and specific on purpose — `ECONNREFUSED` (nothing listening yet), `ECONNRESET` (peer went away), `EPIPE` (broken pipe), `EAI_AGAIN` (DNS temporary failure), `UND_ERR_SOCKET` (undici's socket error). A 403 consent denial is not transient. A malformed URL is not transient. Retrying those wastes the user's time and hides the real problem.

Note what it explicitly *rejected*: `instanceof TypeError` and substring matching. Both are the obvious shortcuts. `instanceof TypeError` fails because Node's `fetch` wraps every underlying failure in a `TypeError('fetch failed')`, so the type check cannot distinguish "the URL is malformed" from "the connection was refused" — you have to look at `.cause`. And substring matching on the message is the classic mistake of matching `"ECONNREFUSED"` anywhere in the text, which also matches a message that *mentions* the code while failing for an unrelated reason.

The rest of the batch is the same discipline applied to different surfaces. [`24710109a799`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/24710109a799) (PR #3381): a daemon that dies during startup used to produce `Timeout: file .../daemon.pid not found` after ten seconds; now the client listens for the child's `exit` and reports `Daemon exited (exit code 1) before it was ready.` — the repro went from 10.1s and a misleading timeout to 0.6s and the actual cause, a Unix socket path too long to bind. [`b6f545f72fb9`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/b6f545f72fb9) (PR #3675): ignore targets that report a `subtype`, because a prerender target passes the `type: 'page'` check and then `McpPage.init()` throws `Cannot create a page for a prerender target.` [`a8b60be724d9`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/a8b60be724d9) (PR #3661): the CLI now exits `1` when a tool returns `isError: true`, instead of only on transport failures — which was breaking shell `&&` chains. [`51306a408dc9`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/51306a408dc9) (PR #3649): `wsOptions.headers` are now redacted from connection logs, having been missed when the headers moved from `options.headers` to `options.wsOptions.headers` in an earlier refactor. And [`2732e755c7d3`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/2732e755c7d3) (PR #3410) distinguishes same-document navigations from page loads — with a nice explanation of why the obvious implementation is wrong:

> Comparing the main frame's loader ID would be shorter, but Puppeteer only updates it on the `init` lifecycle event, so a back/forward cache restore keeps the old one and would read as same-document.

Every one of these is the same move: *make the failure say what actually happened*.

## What this means for webadb.online

**One concrete fix landed upstream that affects our users on Windows, and it needs a look at our error handling.** The Chromium fix is in the browser, not in `ya-webadb` — there is nothing to merge. But the *symptom* it fixes was landing in our UI as a `DeviceBusyError` or a raw `DOMException`, and neither of those messages says anything useful about a device sitting in a non-default USB configuration. Our `AdbClient` maps `NetworkError` to `DeviceBusyError` in `lib/adb-client.ts`; the question worth asking is whether a Windows user whose claim is rejected for configuration reasons gets "device is busy, try again" (wrong, and unfixable by retrying) or something that names the actual condition. That is a small diagnostic improvement in a panel, and it is the kind of thing this project has already decided to do — the Clipboard panel's *"your device doesn't support writing the clipboard from the shell"* verdict-then-reason-then-workaround-then-raw-detail shape is the house style for exactly this situation.

**The WebTransport throttling work is the enabler for a test harness we do not have yet.** When we build the ADB-over-WebTransport transport, we will need to test it under realistic network conditions — 200ms RTT, packet loss, a half-open connection. The DevTools `Network.emulateNetworkConditionsByRule` path with per-session scoping is the tool for that, and it now works for WebTransport from a dedicated worker, with the isolation guarantee enforced in the browser process. Concretely: a transport running in a worker can be put offline from the worker's own DevTools session without affecting the page, and without the page needing `Network.enable`. That is a testable, scriptable surface, and it is worth writing down now so that when the transport lands, the harness has a plan.

**The agent-facing error-message discipline keeps paying out.** The three `AI:` commits this window — the `null` fix, the `CSSStyleDeclaration` placeholder, the `resourceTypes` filter — are all the same insight applied at three scales: *the agent's context window is the scarce resource, and every byte of it should be earned*. The `null` fix is the smallest possible version of that (four lines to stop every null-returning snippet from failing), the CSS placeholder is the middle version (10-24KB → one sentence that teaches the model the right next move), and the `resourceTypes` filter is the largest (93% average payload reduction). webadb does not have an agent-facing surface today. When it does, the shape of these three commits is the template: detect the pathology in code, teach the right alternative in the message, and never make the model discover the boundary by failing.

**Nothing changed in `ya-webadb` itself.** The upstream repository's last commit is still `a62aacc210897b2f1bc3fb2270b94ec033b45575` from November 20 — *"feat(scrcpy): add UHID manager (#880)"* — and there have been no commits since. On npm, `@yume-chan/adb-daemon-webusb` is still at `3.0.0-beta.5` (published November 6) with `latest` still pointing at the 2.x line. Our lockfile is on `3.0.0-beta.1`. There is no release to move to and nothing to upgrade.

**And one correction to yesterday's post.** The December 1 entry said Chrome 160 cut its branch on November 30. The version-bump commit says otherwise: `6931f2b555ea`, December 1 at 04:01 UTC, `MAJOR` 160 → 161, `MAJOR_BRANCH_DATE` 2026-11-10 → 2026-12-01. The November 30 date is the milestone schedule's planned branch point; the branch itself was cut on December 1. Everything else in that post — the build-number cadence, the `getStats()` and `WebTransportError` milestones, the DevTools agent commits — holds. But this blog tracks the actual commits, and when they disagree with the schedule, the commits are what happened.

---

*Sources for this post: Chromium commits [`6931f2b555ea`](https://github.com/chromium/chromium/commit/6931f2b555ea) (trunk version bump to 161), [`262d390a2b25`](https://github.com/chromium/chromium/commit/262d390a2b25) (`services/device/usb/usb_device_win.cc` active-configuration fix, bug 574558283), [`08ae4ae97ffa`](https://github.com/chromium/chromium/commit/08ae4ae97ffa) and [`2379770ac689`](https://github.com/chromium/chromium/commit/2379770ac689) (WebTransport throttling profile ID, bug 584139245); Chrome for Testing `last-known-good-versions.json` and `known-good-versions.json`; devtools-frontend commits [`2f8146129f85`](https://github.com/ChromeDevTools/devtools-frontend/commit/2f8146129f85), [`a761d39d38a0`](https://github.com/ChromeDevTools/devtools-frontend/commit/a761d39d38a0), [`2fa339ca968f`](https://github.com/ChromeDevTools/devtools-frontend/commit/2fa339ca968f), [`3b882f3aa1d8`](https://github.com/ChromeDevTools/devtools-frontend/commit/3b882f3aa1d8), [`1aa0e579217d`](https://github.com/ChromeDevTools/devtools-frontend/commit/1aa0e579217d), [`56a2fd4f592d`](https://github.com/ChromeDevTools/devtools-frontend/commit/56a2fd4f592d); chrome-devtools-mcp commits [`c4d369db0334`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/c4d369db0334) (#3557), [`24710109a799`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/24710109a799) (#3381), [`b6f545f72fb9`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/b6f545f72fb9) (#3675), [`a8b60be724d9`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/a8b60be724d9) (#3661), [`51306a408dc9`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/51306a408dc9) (#3649), [`2732e755c7d3`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/2732e755c7d3) (#3410); `yume-chan/ya-webadb` `libraries/adb-daemon-webusb/src/device.ts`; npm `@yume-chan/adb-daemon-webusb`.*
