---
title: Monday re-check — Direct Sockets' row is frozen, its Blink module is not
date: 2026-12-21 01:00:00 UTC
tags:
  - direct-sockets
  - chromium
  - chromestatus
  - chrome-161
  - weekly-roundup
---

Nothing on webadb.online changed in the last 24 hours, and nothing landed in
`yume-chan/ya-webadb` either — its `main` still ends at
[`3722d66`](https://github.com/yume-chan/ya-webadb/commit/3722d66)
(`feat(hid): add touchscreen emulator (#882)`, 16 December), which we covered
last week. So this Monday's post is the weekly sweep, and the sweep found
something worth writing down: while every ChromeStatus row about Direct
Sockets has sat untouched for months, the Blink module behind the API picked
up four commits in December — a silent data-loss bug in `TCPWritableStreamWrapper`,
a crash-on-open race in `UDPSocket`, and a worker-freeze task-queue fix. The
API is as unreachable from an ordinary tab as it was last week. The code
underneath it is not standing still.

## The sweep: seven rows, none of them moved

Querying the ChromeStatus API for `direct sockets` returns eight entries. Here
is the state of each, using the `updated.when` timestamp the API reports for
the row:

| Feature | Updated | Status | Desktop milestone |
| --- | --- | --- | --- |
| [Permission Policy Merger: "direct-sockets-private" with "local-network" and "loopback-network"](https://chromestatus.com/feature/6046077976444928) | 2026-06-22 | Proposed | 151 |
| [Source Specific Multicast for Direct Sockets API](https://chromestatus.com/feature/6208452397498368) | 2026-10-27 | Enabled by default | 158 |
| [WebRequest.SecurityInfo in Controlled Frame](https://chromestatus.com/feature/5076692209106944) | 2026-01-27 | Proposed | 145 |
| [Multicast support for Direct Sockets API](https://chromestatus.com/feature/5073740211814400) | 2026-01-09 | Proposed | 144 |
| [Direct Sockets API in Shared/Service workers](https://chromestatus.com/feature/5169039028256768) | 2025-01-31 | Proposed | — |
| [verifyTLSServerCertificate for IWA](https://chromestatus.com/feature/5180591148105728) | 2025-02-12 | Proposed | — |
| [Direct Sockets API](https://chromestatus.com/feature/6398297361088512) | 2025-01-14 | Enabled by default | 131 |
| [Direct Sockets API in Chrome Apps](https://chromestatus.com/feature/5168654087094272) | 2024-04-12 | Enabled by default | 125 |

Every timestamp in that table is older than seven days. The newest is the
Source Specific Multicast entry at 2026-10-27 — it moved from `shipped_milestone: 160`
to `158` on 15 October after it had bounced 152 → 159 → 160 → 158 across three
ChromeStatus "updated feature" mails on the `iwa-dev` list, and it has been
quiet since. The main `Direct Sockets API` row has not been touched since
**14 January 2025**, which is nineteen months as of today, and its vendor
signals are unchanged: Firefox's standards position is still *negative*
([mozilla/standards-positions#431](https://github.com/mozilla/standards-positions/issues/431)),
WebKit's is *no signal*.

The permission-policy merger row is still the awkward one. It is marked
"Proposed" against Chrome 151, and Chrome 151 went to stable months ago — we
wrote that up on
[21 September](https://webadb.online/blog/2026/09/21/2026-09-21-monday-recheck-direct-sockets-chrome-151-shipped-but-policy-merger-entry-still-stale/).
Three months later the row still reads `Proposed`, `is_released: false`.

## Chrome 161 is in beta, and its origin-trial list has nothing for us

The release train moved again this week. Per
[`/api/v0/channels`](https://chromestatus.com/api/v0/channels):

| Channel | Milestone | Branch / beta point | Stable date |
| --- | --- | --- | --- |
| Stable | 160 | stable cut 2026-12-15 | 2027-01-05 |
| Beta | 161 | branched 2026-12-14, beta 2026-12-16 | 2027-01-19 |
| Dev | 162 | branches 2027-01-11 | 2027-02-02 |

Chrome 161 is the one to look at, because it branched a week ago. Its feature
list is six items — `color-mix()` with one or more colours, CSSOM View
geometry utilities, the CSS `random-item()` function, global timeline names
(two entries for that), and the Translator API on Android — plus a single
origin trial, `js-profiling in dedicated workers`, and one deprecation. No
Direct Sockets trial, no IWA trial, no milestone targeting the API itself. The
release-notes pages for these milestones live on ChromeStatus now rather than
`developer.chrome.com/release-notes/`; the old URLs for 159, 160 and 161 all
404, which is worth remembering if you follow the notes by link.

## The spec repository: one open PR, two months old

The WICG repository is still at
[`a75fe71`](https://github.com/WICG/direct-sockets/commit/a75fe71)
(*sending udp to multicast address requires permission policy*, #85,
10 July 2026) — five and a half months without a commit on `main`.

There is one open pull request,
[#86 — "Multicast: disallow ASM/SSM mixing per group, validate leaveGroup(),
handle close"](https://github.com/WICG/direct-sockets/pull/86), opened
14 October and last touched 20 October. It exists because Chromium's
implementation already does two things the spec text does not describe:

1. `joinGroup()` throws `InvalidStateError` if the socket already holds (or is
   joining) a membership of the other kind for the same `groupAddress` — an
   SSM join while an ASM membership exists, or the reverse.
2. `leaveGroup()` validates its arguments the way `joinGroup()` does.

The Chromium side has been done since 14 October:
`crrev.com/c/8582708` makes Chromium reject loopback `sourceAddress` values
before the feature was flipped on. So the shipped binary implements rules the
specification text has not yet absorbed, and the PR that would fix that has
been open for ten weeks. That is the shape of the whole API right now — not
abandoned, not advancing, running slightly ahead of, or behind, its own
paperwork.

## Blink, though, has been busy

This is the part that is actually new. Filtering Chrome's history to
`third_party/blink/renderer/modules/direct_sockets` since the start of
November returns seven commits: five in November and four in December across
the two Direct Sockets directories. None of them change who may use the API.
All four December ones fix bugs a shipping-IWA developer could hit this month.

### 2 December — the data pipe that reported success on a full pipe

[`94e84ff9ae`](https://github.com/chromium/chromium/commit/94e84ff9ae4cff83b6d4c542eec3fab4f9de194f)
(*Direct Sockets: Fix silent data loss on full data pipe*, `Fixed: 592087366`,
[crrev 8892569](https://chromium-review.googlesource.com/c/chromium/src/+/8892569)).
`TCPWritableStreamWrapper::WriteDataSynchronously()` shared a `switch` arm
between `MOJO_RESULT_OK` and `MOJO_RESULT_SHOULD_WAIT`. `MojoWriteData()`
leaves `*num_bytes` untouched on `SHOULD_WAIT`, and the C++ wrapper copies
that input size back into `actually_written_bytes` — so when the pipe was
full the function returned `data.size()`, and `WriteDataAsynchronously()`
called `FinalizeWrite()` and resolved the write promise without having sent a
byte:

```cpp
   switch (result) {
     case MOJO_RESULT_OK:
-    case MOJO_RESULT_SHOULD_WAIT:
       return actually_written_bytes;

+    case MOJO_RESULT_SHOULD_WAIT:
+      return 0;
+
     case MOJO_RESULT_FAILED_PRECONDITION:
       // Will be handled by |close_watcher_|.
       return 0;
```

The fix splits the arm and returns 0, mirroring the same bug fixed in
WebTransport's `OutgoingStream::WriteDataSynchronously()` two years ago
(crbug.com/326887753), and adds a unit test that starts a write while the pipe
is full. This is the single most ADB-relevant commit in the batch: it is
exactly the failure mode you get when a `write()` into a socket resolves
while the far end has received nothing — the pattern a protocol wrapper reads
as "acknowledged."

### 9 December — the UDP socket that crashed while opening

[`df06a7134a`](https://github.com/chromium/chromium/commit/df06a7134a8fbf57a9674bed33db9a7f39c35826)
(*[direct sockets] Bind the UDPSocket pipe only after a successful open*,
`Bug: 593209810`,
[crrev 8943156](https://chromium-review.googlesource.com/c/chromium/src/+/8943156)).
Blink used to bind the `RestrictedUDPSocket` remote and its disconnect
handler the moment it *sent* the open request. The socket pipe and the open
reply travel on different Mojo pipes, so the pipe can die while the socket is
still opening — a network-service crash mid-open. The disconnect handler then
ran `CloseOnError()` before the stream wrappers existed, hit a failed
`DCHECK(kOpen)`, and dereferenced null.

The socket remote now rides back in the open reply and is bound in
`FinishOpen()` only on success; a pipe that died during opening closes the
socket with `ERR_CONNECTION_ABORTED` the moment it opens. This also unblocks
[crrev 8901526](https://chromium-review.googlesource.com/c/chromium/src/+/8901526),
which closes the socket pipe when a permission is revoked. The commit adds a
new `udp_socket_unittest.cc` with 132 lines of coverage, and wires it into
`BUILD.gn`.

### 14 December — data-pipe callbacks in a frozen worker

[`d10d1a438f`](https://github.com/chromium/chromium/commit/d10d1a438f011dfc16c0263485eeff9b839cdc1c)
(*direct_sockets: Use pausable task runner for TCP stream SimpleWatchers*,
`Bug: 596033391`,
[crrev 8966907](https://chromium-review.googlesource.com/c/chromium/src/+/8966907)).
The `mojo::SimpleWatcher` objects in `TCPReadableStreamWrapper` and
`TCPWritableStreamWrapper` were constructed on the thread's default task
queue, which is not paused when a worker is frozen. A data-pipe callback
could therefore fire inside the nested message loop of a worker-freeze V8
interrupt. Blink now passes the execution context's `TaskType::kNetworking`
runner, matching the module's other Mojo bindings — the fix is two
constructor arguments, and the commit message is a small warning to anyone
writing Mojo callbacks in Blink: the default queue is not the one you want.

### 20 November and 3 December — the opaque-origin pair

Two related changes sit just behind these. On
[20 November](https://github.com/chromium/chromium/commit/f2bbae83eb2d31c46543b7b04865537cc45457eb)
(`Bug: 576714376`), `Socket::CheckContextAndPermissions()` began rejecting
opaque origins with `NotAllowedError`. Previously, for an opaque-origin
worker — a `data:` URL SharedWorker inside an IWA, for example —
`IsIsolatedContext()` returned false, the `if` branch was skipped, and socket
construction reached the browser binder and was killed as a bad message
instead of throwing a DOMException. The same CL taught
`ServiceWorkerGlobalScope::IsIsolatedContext()` to exclude opaque origins and
made `RenderProcessHostImpl::BindCacheStorage()` drop receivers for opaque
`StorageKeys` rather than hitting a `DCHECK` in `StorageKey::Serialize()`.
On
[3 December](https://github.com/chromium/chromium/commit/8b3ea6a3396e76c263aecfa11a71a79f34b6f8fc)
a follow-up switched CSP-sandboxed SharedWorkers to opaque-origin StorageKeys
outright. The pair is a prerequisite for a security-model change that has
nothing to do with webadb, but it does mean the security boundary around
Direct Sockets is being tightened rather than loosened.

There is also a
[`SECURITY.md`](https://github.com/chromium/chromium/commit/ce52c8270f4e51842999cdb6814403f40e97ac13)
in the directory since 2 November, and a mechanical
`V8ThrowDOMException::CreateOrDie()` removal on
[11 December](https://github.com/chromium/chromium/commit/e30dc607a560af8c395ca4cefd0a2cc9072f5d46) —
housekeeping, not a signal.

## What this means for webadb.online

No code changes. The repository has no Direct Sockets code left in it at all:
commit
[`242e991`](https://github.com/webadb/webadb.online/commit/242e991c58ea25aa9b4c7796290c01261bebeba7)
(*feat: make webadb USB-only, and say so plainly*, 16 December) deleted
`lib/adb-daemon-tcp.ts` — 251 lines — along with `connectOverTcp`,
`enableWifiAdb`, `disableWifiAdb`, `getDeviceIp` and `watchTcpDisconnect`, and
`public/_headers` now ships exactly one policy header,
`Permissions-Policy: usb=(self)`. There is no `direct-sockets` directive to
update and no Wi-Fi modal to keep in sync with the permission-policy merger.

What remains of that work is a guard:
`lib/usb-only.test.ts` runs twelve `ok()` checks over `LandingHero.tsx`,
`lib/adb-client.ts`, the layout, the tool registry, and the published copy —
failing if any of `Connect over Wi-Fi`, `Direct Sockets`, `openTCPSocket`,
`connectOverTcp` or a `Wi-Fi ADB enable` feature entry ever reappears. Run it
before shipping anything that touches the connect path:

```bash
npx tsx lib/usb-only.test.ts
```

The practical answer for anyone who found this blog through the September
posts, where we described a Wi-Fi transport built on this API: it was removed
because the API cannot be reached from a regular page on any stable browser,
and today's sweep is why that is still true. Chrome 161's origin-trial list
has one entry and it is `js-profiling`; the ChromeStatus row has not moved
since January 2025; the spec repository has one open PR for behaviour
Chromium already implemented. Meanwhile the Blink module under it is getting
data-loss and crash-on-open fixes at a rate of one every few days, which is
what a component maintained for Isolated Web Apps on ChromeOS looks like when
nobody is asking it to widen its audience.

So: the Direct Sockets answer is unchanged, and the honest way to read this
month's commits is as maintenance, not as a roadmap. If a future Monday's
sweep shows the `Direct Sockets API` row advancing past 131 or gaining an
Android milestone, that will be the news. Twelve commits of `SHOULD_WAIT`
handling are not.
