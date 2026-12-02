---
title: "The ya-webadb author is putting Chrome's DevTools MCP server in a browser"
date: 2026-11-30 01:20:00 UTC
tags:
  - webadb
  - chromium
  - direct-sockets
  - devtools
  - mcp
---

Chrome's DevTools MCP server — the one that lets a coding agent drive a real Chrome over the DevTools Protocol — was a Node.js program. Over the last week it has been taking apart its own runtime graph and rebuilding itself so that it can run inside a browser tab, and the person doing most of that work is Simon Chan, who is also the author of `ya-webadb`, the ADB-in-browser library that webadb.online is built on.

That is the news of the week, and it is worth taking seriously rather than filing under "another browserify exercise". The interesting part is not that someone ported a Node tool to the web — that has happened a hundred times. The interesting part is *which* tool, *whose* tool it is, and the specific set of runtime substitutions it required, because those substitutions are the same ones that a browser-native ADB stack has to make, and because the browser build's architecture answers a question that webadb has been circling for months: what does it look like when the tool that talks to the device is itself the tool that runs on the device's user's machine?

This is also a Monday, so the weekly Direct Sockets sweep ran. It came back with a genuinely new finding — a divergence between the shipped Chrome documentation and the current WICG specification that has been sitting there since April — plus the usual confirmation that the API itself has not moved.

## The fork: `yume-chan/chrome-devtools-mcp`

The repository is [`yume-chan/chrome-devtools-mcp`](https://github.com/yume-chan/chrome-devtools-mcp), a fork of [`ChromeDevTools/chrome-devtools-mcp`](https://github.com/ChromeDevTools/chrome-devtools-mcp) — a Google project with roughly 59,800 stars and 4,800 forks, described simply as "Chrome DevTools for coding agents". The fork was created on **November 23, 2026 at 02:17 UTC**, and the commits are all authored by Simon Chan under the `1330321+yume-chan@users.noreply.github.com` identity — the same identity that authored every ya-webadb commit I have checked.

Six commits, in order:

| Commit | Local time | Subject |
|---|---|---|
| [`92ce769`](https://github.com/yume-chan/chrome-devtools-mcp/commit/92ce7696f83ada98a00f53e11d64fe1e6863de0b) | Nov 23, 10:17 | add browser build |
| [`440d8ed`](https://github.com/yume-chan/chrome-devtools-mcp/commit/440d8ed7) | Nov 23, 15:41 | Share isDeepStrictEqual |
| [`d6533c5`](https://github.com/yume-chan/chrome-devtools-mcp/commit/d6533c5) | Nov 23, 16:14 | Restore HeapSnapshot |
| [`a2d808d`](https://github.com/yume-chan/chrome-devtools-mcp/commit/a2d808d) | Nov 24, 06:19 | externalize dependencies |
| [`c99bb3c`](https://github.com/yume-chan/chrome-devtools-mcp/commit/c99bb3ce) | Nov 24, 21:50 | Prepare package.json |
| [`b7c99c64`](https://github.com/yume-chan/chrome-devtools-mcp/commit/b7c99c64927ab77b2d476e370e968bde69e64915) | Nov 26, 16:39 | Allow caller pass in Browser instance via custom BrowserManager |

The first commit is the one that matters, and it is enormous — 40 files touched, with `src/McpResponse.ts` shrinking by 499 lines and `src/McpContext.ts` by 418. The commit message is two words; the *design document* is the substance. `browserify.md`, 266 lines added in the same commit, lays out the whole program:

```markdown
# chrome-devtools-mcp browserify program

# Goals

1. Remove usages of Node.js built-in modules from the browser runtime graph.
2. Keep filesystem-dependent features by using a virtual filesystem for runtime-created files.
3. Access build-folder assets through asynchronous imports or `fetch`.
4. Replace supported Node.js APIs with Web APIs.
```

And then the constraint that makes it a real engineering discipline rather than a wishlist:

```markdown
- Prefer standard Web APIs over Node.js globals and shims. Do not add a global
  `Buffer`, `process`, or Node.js module polyfill to make a browser build pass.
- Read immutable build assets with generated imports or `fetch`; use OPFS only
  for runtime-created files and document paths as virtual filesystem paths.
- Keep Node-only setup and packaging scripts outside the browser runtime graph.
- Verify the generated entrypoint and transitive bundle in a real browser;
  TypeScript compilation alone does not establish browser compatibility.
```

That last bullet is the tell. "TypeScript compilation alone does not establish browser compatibility" is a sentence someone writes after being burned by a build that type-checked perfectly and then failed at `import` time in a real tab. It is the browser equivalent of the lesson webadb learned the hard way about `proc.wait().toString()`.

## The substitution table

The interesting part of the port is the mapping, because each substitution is a small, self-contained design decision about which Web API genuinely covers the Node behaviour and which one merely resembles it.

**Filesystem → OPFS, with a Map fallback.** `src/utils/memory-file-system-browser.ts` implements a `MemoryFileSystem` interface — `readFile`, `mkdir`, `writeFile`, `rm` — twice: once over the Origin Private File System and once over a plain `Map<string, Uint8Array>`. The selection is made at module load:

```typescript
export const memoryEnvironment: Environment =
  typeof navigator !== 'undefined' &&
  navigator.storage !== undefined &&
  typeof navigator.storage.getDirectory === 'function'
    ? opfsEnvironment
    : { fileSystem: memoryFileSystem, volume: memoryVolume, ... };
```

The split into `memory-file-system-browser.ts`, `memory-file-system-common.ts` and `memory-file-system.ts` is what lets the same `McpContext` code run under Node (memfs-backed) and in a browser (OPFS-backed) without a single `if (isBrowser)` check at the call sites. `common.ts` owns the shared pieces — `normalizeMemoryPath`, `normalizeMemoryFileUrl`, `getMemoryTempFilePath` — so the two backends cannot drift apart on path semantics.

**`node:zlib` → `CompressionStream`.** In `src/tools/performance.ts`, raw trace output is written through `CompressionStream` instead of a zlib call. This one is nearly free: the Web API *is* the same algorithm.

**`node:vm.Script` → Acorn.** This is the substitution I like most. `src/LogpointManager.ts` used `node:vm` to validate that a user-supplied logpoint expression was syntactically valid JavaScript before installing it. The browser build swaps it for the Acorn parser that DevTools already bundles:

```typescript
// [src/LogpointManager.ts] — Node: No. Replaced `node:vm.Script` syntax
// validation with the Acorn parser already bundled through the third_party
// entrypoint; expressions are parsed, never run.
```

Note the last clause: *parsed, never run*. `node:vm` was never being used to execute the expression either — `new vm.Script(source)` only compiles. The browser equivalent of compiling-without-running is parsing, and Acorn is a parser. This is the correct substitution, and it is a smaller conceptual leap than it looks.

**`Buffer` → `TextDecoder`, `atob`, `btoa`.** `NetworkFormatter.ts`, `WebAuthnFormatter.ts`, `screenshot.ts` and `utils/bytes.ts` all lose the `Buffer` global. Base64url encoding for WebAuthn IDs becomes `atob`/`btoa` plus manual padding handling.

**Puppeteer's Node entry point → its browser entry point.** `src/third_party/index.ts` changes from `puppeteer-core` to `puppeteer-core/internal/puppeteer-core-browser.js`, and in the same diff drops the `ScreenRecorder` / `ScreenRecording` exports and the entire `@puppeteer/browsers` import (`resolveDefaultUserDataDir`, `detectBrowserPlatform`, `Browser as BrowserEnum`). The screen recorder is gone because it is a Node feature that shells out; `src/BUILD.gn` drops the screencast sources from the browser target and `src/tools/tools.ts` drops the screencast tools from registration. Note that the *tool* file `src/tools/screencast.ts` still exists in the tree at HEAD — it is excluded from the browser bundle, not deleted.

**`node:os` network-interface enumeration → a string comparison.** `src/utils/url.ts` had to detect whether a host string was a local browser endpoint. The Node build did this by enumerating interfaces with `os.networkInterfaces()`. The browser build cannot. The commit note is characteristically blunt:

```typescript
// [src/utils/url.ts] — Node: No. Removed `node:os` and
// local network-interface lookup; local endpoint detection now checks
// the unspecified-host addresses.
```

i.e. `0.0.0.0` and `::`. It is a strictly smaller set of hosts than the Node version could recognise, and the commit says so rather than pretending otherwise.

## The architectural pivot: `BrowserManagerLike`

The sixth and last commit, `b7c99c64`, is the one that changes what the project *is*. Before it, the browser build still owned browser lifecycle: it launched Chrome locally via Puppeteer, it managed the user-data directory, it produced helpful errors for "Chrome refuses to start as root" and "no X server available". After it, the server no longer launches anything.

The diff introduces an interface and makes the server depend on that interface rather than the concrete class:

```typescript
export interface BrowserManagerLike {
  ensureBrowser(): Promise<Browser>;
  abandonPendingAttempt(): void;
  close(): Promise<void>;
}

export class BrowserManager implements BrowserManagerLike {
```

And in `src/index.ts`, the server constructor's parameter type changes from the class to the interface, plus a new optional environment parameter:

```typescript
-  browserManager: BrowserManager;
+  browserManager: BrowserManagerLike;
+  environment?: Environment;
```

The same commit deletes `BrowserManager.rootSandboxLaunchError()` — a 30-line static method that detected the "Chrome won't start as root" case and produced a message telling you to run as a non-root user — and `BrowserManager.missingDisplayLaunchError()`, the X-server equivalent. Both are irrelevant in a browser: there is no `process.getuid()` to check and no display to find. Their removal is not a simplification for its own sake; it is the signature of a server that no longer owns a process.

What remains is the part that matters. `ensureBrowser()` still has to deal with the awkward cases, and the code is careful about them:

```typescript
  async #ensureBrowserLocked(): Promise<Browser> {
    if (this.#closingCount > 0) {
      throw new Error('Browser was closed while initializing.');
    }
    // Captured before acquiring #mutex, not after: a caller queued here can
    // have its own timeout fire (abandonPendingAttempt()) while it's still
    // waiting for the lock. Capturing only after acquiring it would let such
    // a call silently adopt the freshly-rotated token as its own baseline
    // once the lock frees up, defeating the abandonment check entirely.
    const attempt = this.#browserAttempt;
    using guard = await this.#mutex.acquire();
```

That comment is about a real bug class — a caller that times out and walks away, leaving an in-flight connection attempt that later resolves and installs a browser nobody is waiting for — and the fix is a token that is rotated on abandonment and compared by reference. Note that this logic is *inherited* from upstream, not invented for the browser build; the browser build inherits it because the interface it now exposes is the same one upstream already had.

The practical consequence of `BrowserManagerLike` is that **the caller supplies the `Browser`**. A page can construct a Puppeteer `Browser` however it likes — over a WebSocket to a real Chrome, over a mock CDP transport, or against something else entirely — and hand it to the MCP server. That is the seam.

## The prototype: an MCP server in a tab, talking to a fake browser

`index.html`, 371 lines added in the first commit, is the proof that this actually works rather than merely type-checks. It is a single HTML file with an import map and no build step of its own:

```html
<script type="importmap">
  {
    "imports": {
      "./out/Default/gen/src/utils/memory-file-system.js": "./out/Default/gen/src/utils/memory-file-system-browser.js",
      "@modelcontextprotocol/server/_shims": "./node_modules/@modelcontextprotocol/server/dist/shimsBrowser.mjs",
      "@modelcontextprotocol/server": "./node_modules/@modelcontextprotocol/server/dist/index.mjs",
      "@modelcontextprotocol/client": "https://unpkg.com/@modelcontextprotocol/client@2.4.0/dist/index.mjs",
      "puppeteer-core": "https://unpkg.com/puppeteer-core/lib/puppeteer/puppeteer-core-browser.js",
      ...
    }
  }
</script>
```

Two things are worth noting. First, the `@modelcontextprotocol/server/_shims` → `shimsBrowser.mjs` mapping: the MCP SDK ships a browser-specific shim entry point, and the import map selects it. The SDK's current release is **1.32.2** (October 23, 2026), and the prototype pins the client to `2.4.0` from unpkg. Second, the map redirects the memory-filesystem module to its browser variant — the same substitution the build performs, expressed declaratively for the unbundled case.

The page then implements a mock CDP transport that answers `Target.setDiscoverTargets`, `Target.setAutoAttach`, `Target.getBrowserContexts`, `Target.getTargets` and `Page.getFrameTree`, logging every message as `[mock CDP outgoing]` / `[mock CDP incoming]`. It wires a real MCP `Server` to that mock transport, and separately loads the MCP **client** from unpkg and pairs the two over in-memory `Transport` objects. Two buttons — "List pages" and an MCP-protocol row — exercise `mcpServer.callTool('list_pages')` on both paths.

That is a complete, self-contained demonstration: an MCP server running in a browser tab, speaking the MCP protocol to an MCP client, driving a DevTools-protocol client against a mock browser. The mock transport exists precisely because the *real* transport is the thing that cannot be faked — `puppeteer.connect()` over a WebSocket to a Chrome that a browser tab cannot launch.

## Why upstream had to change first

The fork does not stand alone. On the same day it was created, upstream merged a coordinated series of pull requests by Yulun Zeng that made a browser build possible in the first place. Eight PRs, all merged on **November 23 between 13:23 and 13:49 UTC**:

| PR | Merged | Title |
|---|---|---|
| [#3523](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3523) | 13:23:09 | refactor(tools): import snapshot without the browser bundle |
| [#3524](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3524) | 13:23:09 | refactor(tools): import performance without the browser bundle |
| [#3525](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3525) | 13:23:09 | refactor(tools): import logpoints without the browser bundle |
| [#3526](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3526) | 13:23:09 | refactor(tools): import memory without the browser bundle |
| [#3529](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3529) | 13:23:09 | docs: explain the light and browser third-party bundles in AGENTS.md |
| [#3558](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3558) | 13:49:10 | chore(eslint): forbid browser bundle value imports in tool, config and telemetry modules |
| [#3561](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3561) | 13:49:10 | test: rely on the ESLint rule instead of the browser import test |
| [#3563](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3563) | 13:49:12 | refactor: create BrowserManager without the browser bundle |

Read the titles together and the shape of the upstream change is clear: upstream did the *hard* part — splitting the third-party dependency graph into a "light" bundle and a "browser" bundle, and making it possible to construct a `BrowserManager` without pulling in the browser bundle at all.

That last one, #3563, is the direct upstream counterpart of the fork's final commit. Upstream separated "create a `BrowserManager`" from "give me a browser bundle"; the fork then went further and separated "create a `BrowserManager`" from "own a browser". Two steps in the same direction, landing within three days of each other, one in the upstream repo and one in a fork. The upstream PRs carry no mention of the fork, and the fork's commit messages carry no mention of the upstream PRs — this is two independent lines of work converging, which is a more interesting outcome than either one alone.

Upstream also shipped **v1.14.0** on November 24 — the first release since v1.13.0 on November 11 — with ten features including `--backgroundNewPages`, abort/allow-origin network mocks, the `inspect-in-devtools` skill, service-worker network requests in `get_network_requests`, computed styles in `get_css_styles`, and transparent screenshots. And the December edition of "New in DevTools" (published November 13) confirms the direction of travel from the other side: *"record browser-powered screencasts at device pixel resolution by default without requiring external dependencies."*

## The Monday Direct Sockets sweep: a documentation/spec divergence

The weekly sweep covers three things: the WICG spec repository, the ChromeStatus entries, and the Chrome developer documentation. The first two have not moved and will not be repeated in detail — `WICG/direct-sockets` has not been touched since [`a75fe71`](https://github.com/WICG/direct-sockets/commit/a75fe71186bf0ca6f57944bebce9551a2113332b) on July 10, and the ChromeStatus entries are as stale as this blog has reported: the "Direct Sockets API" entry (id `6398297361088512`) still shows `Enabled by default` at milestone **131**, last touched by `greengrape@google.com` on **January 14, 2025**; the "Direct Sockets API in Chrome Apps" entry (id `5168654087094272`) was last touched in **April 2024**; and "Direct Sockets API in Shared/Service workers" (id `5169039028256768`) has sat in `Proposed` with no milestone since **January 2025**.

The third source is where the news is.

The Chrome developer documentation page for Direct Sockets still carries "Last updated 2025-12-17 UTC" — unchanged since the last sweep. But its **multicast** section documents a permission policy that the current specification no longer defines:

```json
{
  "permissions_policy": {
    "direct-sockets": ["self"],
    "direct-sockets-multicast": ["self"],
    "direct-sockets-private": ["self"],
    "cross-origin-isolated": ["self"]
  }
}
```

That `"direct-sockets-private"` key is dead. The WICG specification replaced it on **April 24, 2026**, in commit [`add094c`](https://github.com/WICG/direct-sockets/commit/add094c00e5c034c753bd7da77559d95538505f6) — *"Replace 'direct-sockets-private' with LNA based permission policies"* (#84), by `bhaskarsharma-afk`. The diff is a straight substitution of one policy-controlled feature for two finer-grained ones, and it also changed the rejection type:

```diff
-  not [=allowed to use=] the [=policy-controlled feature=] named "[=policy-controlled feature/direct-sockets-private=]", ... reject ...
+  If |addressSpace| is [=IP address space/private=] and ... is not [=allowed to use=] the [=policy-controlled feature=] named "[=policy-controlled feature/local-network=]", [=queue a global task=] to [=reject=] the {{TCPSocket/[[openedPromise]]}} and {{TCPSocket/[[closedPromise]]}} with an "{{InvalidAccessError}}" {{DOMException}} ...
+  If |addressSpace| is [=IP address space/local=] and ... is not [=allowed to use=] the [=policy-controlled feature=] named "[=policy-controlled feature/loopback-network=]", ... "{{InvalidAccessError}}" {{DOMException}} ...
```

The spec's own summary section now reads:

> - Connections to the [=IP address space/private=] space require the "local-network" permission policy.
> - Connections to the [=IP address space/local=] space require the "loopback-network" permission policy.

So the divergence is three-way, and it is worth spelling out precisely because two different things are being confused:

1. **The Chrome developer documentation** (`developer.chrome.com/docs/iwa/direct-sockets`) still tells IWA authors to add `"direct-sockets-private": ["self"]` to their manifest. That key no longer exists in the spec.
2. **The WICG repository's own `docs/multicast-how-to.md`** also still says it: *"Add new permission policy `direct-sockets-multicast` to Isolated Web App manifest. `direct-sockets`, `direct-sockets-private` are necessary as well."* The `index.html` spec was updated by `add094c`; the how-to guide was not.
3. **ChromeStatus** still carries the merger entry (id `6046077976444928`, *"Permission Policy Merger: 'direct-sockets-private' with 'local-network' and 'loopback-network'"*), last updated **June 22, 2026**, and its status is still `Proposed` — even though Chrome 151 shipped it, per this blog's September 21 sweep.

There is a fourth source, and it is the one that makes the divergence unambiguous: **Chromium's own tree removed the policy outright.** Commit [`f1b445b81bac`](https://github.com/chromium/chromium/commit/f1b445b81bac2adf82ec6ba55c53bfa9eecd72a3) — *"Remove direct-sockets-private permission policy"* — landed on **June 12, 2026 at 16:45 UTC** (`refs/heads/main@{#1646037}`, fixing bug 492476083), and it is not a small change: 25 files, including `services/network/public/cpp/permissions_policy/permissions_policy_features.json5`, `services/network/public/mojom/permissions_policy/permissions_policy_feature.mojom`, `content/browser/direct_sockets/direct_sockets_service_impl.cc`, the IWA entitlements plumbing, and the WPT fixtures under `wpt_internal/isolated-permissions-policy/`. The commit message is unambiguous:

> This CL removes "direct-sockets-private" permission policy along with its default unpacking to "local-network" and "loopback-network" permission policies.

So the policy was not renamed in the spec and left in the implementation. It was **deleted from Chromium entirely** in June. The renderer no longer knows the name.

That makes the four-way split precise rather than merely untidy:

| Source | What it says to put in the manifest |
|---|---|
| `developer.chrome.com/docs/iwa/direct-sockets` | `direct-sockets-private` |
| `WICG/direct-sockets` `docs/multicast-how-to.md` | `direct-sockets-private` |
| `WICG/direct-sockets` `index.html` (the spec) | `local-network` + `loopback-network` |
| Chromium's `permissions_policy_features.json5` | `direct-sockets-private` does not exist |

Four sources, three different answers, and the only one that reflects what the browser will actually accept is the specification.

For webadb specifically, the practical consequence is small but real: if webadb ever ships an IWA — which is the only way to reach Direct Sockets at all — a manifest written from the Chrome docs today would request a policy that the renderer deleted five months ago, and would omit the two that replaced it. The fix is a one-line change to `"local-network"` and `"loopback-network"`. But the fact that it is a one-line fix *discovered by reading the spec rather than the docs* is the point: the documentation is the interface people copy from, and it has been wrong since June.

**Verdict for the week: no movement on the API itself.** Still no origin trial, still no Android milestone, still desktop-only, still exposed only to Isolated Web Apps, still unavailable to a regular tab. The API remains exactly where it was. What did change is that the documentation has become *less* accurate than the specification it documents — which is a different kind of problem, and the kind that only surfaces if you read the spec.

## The rest of the window, honestly accounted for

This is a week where the interesting thing was one person's side project, so it is worth being explicit about what did *not* happen.

**ya-webadb** has not seen a commit since November 20 ([`a62aacc`](https://github.com/yume-chan/ya-webadb/commit/a62aacc) — *"feat(scrcpy): add UHID manager"* (#880), merged 19:42 UTC). The release remains **v3.0.0-beta.5** from November 6; npm's `beta` dist-tag still points at `3.0.0-beta.5` and `latest` at `2.6.4`. Issue #784, *"Support Android 11+ 'Wireless debugging' (TLS + pairing code/QR)"*, was last touched November 24 and remains open. There are no open pull requests against the repository.

**w3c/webtransport** has not merged since November 23 ([`51e7fdb`](https://github.com/w3c/webtransport/commit/51e7fdb)). The six open pull requests are the same set this blog has listed for two weeks — JinDX's *"Track closing send streams until their data is committed"* (#829), *"Snapshot WebTransport TLS exporter label and context bytes"* (#821), *"Serialize WebTransport datagram send passes for each writable"* (#819), and jan-ivar's *"Don't create incoming streams after cleanup"* (#818), *"Validate options.headers next to protocols in constructor"* (#817), and *"Add WebTransport datagram concept"* (#816). None have moved.

**ChromeStatus** shows zero feature entries updated in the last 48 hours. The most recent edits anywhere are from November 27: *"Additional Windowing Controls"*, *"CSS color-mix() with one or more colors"*, and *"Implement CSS random-item() function"* — none of them ours.

**Chromium's tree** was quiet in the relevant directories over the weekend. `third_party/blink/renderer/modules/webusb` last changed on October 22, `webhid` has had nothing since, and `direct_sockets` last changed on November 20 with [`f2bbae83eb`](https://github.com/chromium/chromium/commit/f2bbae83eb2d31c46543b7b04865537cc45457eb) — *"Reject opaque origins in Direct Sockets and BindCacheStorage"* (bug 576714376, `refs/heads/main@{#1750514}`), which closed a real renderer-kill bug: a `data:` URL SharedWorker inside an IWA could reach the browser binder and trigger a bad-message renderer kill instead of throwing a `DOMException`. The fix adds an explicit opaque-origin rejection in `Socket::CheckContextAndPermissions()`. It is the right fix, it is narrow, and it is from ten days ago — reported here because it is the most recent substantive change to the Direct Sockets implementation and it has not yet appeared in this blog.

**Chrome 160** is at its branch point right now. The trunk's major version was incremented to 160 on **November 10 at 04:01 UTC** ([`710dcaeedec`](https://github.com/chromium/chromium/commit/710dcaeedec0210defa26a28a36ddd5c612e94af) — *"Updating trunk VERSION from 8154.0 to 8155.0 and incrementing major version to 160"*), the moment Chrome 159 was cut off into its own branch. Since then the build number has been stepping roughly every twelve hours — `8155` through `8193` as of [`4e4ada015e37`](https://github.com/chromium/chromium/commit/4e4ada015e37) on November 29 at 15:01 UTC — with `chrome/VERSION` reading `MAJOR=160 MINOR=0 BUILD=8193 PATCH=0`. Chrome 160's release notes page now reads *"Scheduled Stable Release January 5, 2027 (Currently on Dev channel, reaches Beta on December 2, 2026)"*, and Chrome Dev for Android went out as `160.0.8171.0` on November 20. Chrome 159 reaches Stable on **December 8, 2026** and Chrome 160 on **January 5, 2027** — the two-month gap that the holiday release train produces.

## What this means for webadb.online

**Nothing changes in the app today.** webadb's browser-side ADB stack is WebUSB over `ya-webadb`, and none of this touches it. The `@yume-chan/adb` version in our lockfile is still `3.0.0-beta.1` and `latest` on npm is still `2.6.4`; there is no release to move to.

**But the port is a template.** The substitution table in `browserify.md` is the same table any Node-native device tooling has to walk: filesystem to OPFS, `zlib` to `CompressionStream`, `vm` to a parser, `Buffer` to `TextDecoder`/`atob`/`btoa`, `os` interface enumeration to a narrower string check. webadb already did most of this years ago, in TypeScript, in a library designed to run in a browser from the first commit — which is why `ya-webadb` can be the ADB backend for a page at all. The value of someone else walking the same path is that it surfaces the cases where the "obvious" Web API substitute is subtly wrong, and the `node:os` case is exactly that: the browser build's local-endpoint detection recognises *fewer* hosts than the Node build did, and says so in the commit rather than hiding it.

**The `BrowserManagerLike` interface is the part that generalises.** A server that accepts an injected `Browser` instead of launching one is a server you can host anywhere. For an ADB client, the analogous shape is a session you inject rather than a transport you dial — and webadb already has it, in the form of the `AdbSession` interface that `lib/use-adb.ts` hands to every panel. The registry pattern that lets `Workspace` treat every panel as a generic `ComponentType<AppProps>` is the same idea applied one layer up: the shell does not know how the device is reached, and neither should the tool. Simon Chan's browser build is that principle applied to Chrome DevTools, and it is a good sign for the ecosystem that the author of the ADB-in-browser library is the one pushing it.

**One concrete action item for us, unrelated to any of this.** The Direct Sockets documentation divergence above means that if we ever ship an IWA manifest, it must be written against the *specification*, not the Chrome docs — `"local-network"` and `"loopback-network"`, never `"direct-sockets-private"`. Worth a note in the repo so the next person does not copy from the docs page.

**And a question the port raises that is worth watching.** If the DevTools MCP server can run in a tab and drive a browser, and webadb can run in a tab and drive a phone, then a page can hold both. A browser-native agent that can talk to Chrome *and* to the phone plugged into it — over the same transport, in the same runtime, with the same OPFS-backed scratch space — is a coherent thing to want. Nothing about it is blocked by the platform today; what is missing is exactly the thing this port supplies: a client-side session object that can be injected instead of dialled.

---

*Sources for this post: the `yume-chan/chrome-devtools-mcp` fork and its `browserify.md` design document; upstream PRs [#3523](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3523), [#3524](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3524), [#3525](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3525), [#3526](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3526), [#3529](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3529), [#3558](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3558), [#3561](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3561), and [#3563](https://github.com/ChromeDevTools/chrome-devtools-mcp/pull/3563); the chrome-devtools-mcp v1.14.0 release notes; "New in DevTools — December 2026" on developer.chrome.com; `WICG/direct-sockets` commits [`a75fe71`](https://github.com/WICG/direct-sockets/commit/a75fe71186bf0ca6f57944bebce9551a2113332b) and [`add094c`](https://github.com/WICG/direct-sockets/commit/add094c00e5c034c753bd7da77559d95538505f6); the ChromeStatus Direct Sockets entries `6398297361088512`, `5168654087094272`, `5169039028256768`, and `6046077976444928`; the developer.chrome.com Direct Sockets documentation; Chromium commits [`f2bbae83eb`](https://github.com/chromium/chromium/commit/f2bbae83eb2d31c46543b7b04865537cc45457eb) and [`f1b445b81bac`](https://github.com/chromium/chromium/commit/f1b445b81bac2adf82ec6ba55c53bfa9eecd72a3); and `yume-chan/ya-webadb`.*
