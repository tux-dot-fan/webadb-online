---
title: "Two doors to root, three attempts at Ctrl+C, and a WebUSB reset that got reverted"
date: 2026-12-05 01:00:00 UTC
tags:
  - webadb
  - adb
  - webusb
  - chromium
  - devtools
---

webadb.online shipped its largest single day of work in one go — twenty-three commits in twenty-four hours — and the centre of it is a feature that took three attempts and two reverts to get right: running the *whole session* as root, not just one command. Meanwhile Chromium reverted a WebUSB change from October, and the reason it had to is the exact mechanism ya-webadb's claim path depends on. Chrome 160 reached Beta on December 2, which makes the WebTransport surface this blog has been tracking for a week a shipping contract rather than a proposal.

The root-mode work is the story worth telling properly, because the way it ended is the interesting part: the final solution is the one a person would type by hand.

## Two doors to root, and only one of them opens on a Magisk phone

There was already a "Restart ADB as root" item in the app menu, and it had a real limitation: `adb root` asks *adbd* to restart itself with root permissions, and adbd gates that request on `ro.debuggable`. A production `user` build refuses it, no matter how rooted the phone is. On a Magisk-rooted handset — which is most rooted handsets — `ro.debuggable` is 0, so the menu item simply never appeared, and nothing in the app was root even though `su` was sitting right there on the device.

`adb root` and `su` are different doors, and only the second one opens on a production build. [`2849a0e`](https://github.com/tux-dot-fan/webadb-online/commit/2849a0ea8c40f1e1e78377a12d1e9ee59757e98e) adds the second one and, more importantly, makes it global.

The architectural decision is the interesting part. Rather than teaching every panel about root, root mode *swaps two services on the shared `Adb` instance* — `lib/root-mode.ts`, 316 lines, no new dependencies:

```typescript
/**
 * `su -c '<command>'`, with the command quoted for the outer sh.
 */
export function suArgs(command: string): string[] {
  return ["su", "-c", escapeArg(command)];
}
```

`escapeArg` comes from `@yume-chan/adb` — the same quoting the rest of the project already relies on for shell arguments:

```typescript
export function escapeArg(s: string) {
  let result = "";
  result += `'`;
  // ...
  // a'b becomes 'a'\''b', which is 'a' + \' + 'b'
  result += String.raw`'\''`;
  // ...
}
```

The swap covers two places. `subprocess.{shellProtocol,noneProtocol}.spawn(args)` becomes `su -c '<args joined>'`, which catches every shell command in the app — the file manager, the text editor, the system monitor, logcat, the package manager, and the terminal's pty, because `startShellPty` goes through the same service.

The second place is harder, and the reason is worth stating plainly: **`sync` is a separate adbd socket and does not inherit `su`.** The sync service speaks a binary protocol over its own connection to the daemon; it is not a shell, so there is nothing for `su` to wrap. It has to be *replaced* rather than wrapped, so `lib/root-mode.ts` rebuilds `{readdir, read, write}` on top of the shell:

```typescript
async readdir(path: string): Promise<RootSyncEntry[]> {
  const script =
    `cd ${escapeArg(path)} && ` +
    `for f in * .[!.]*; do ` +
    `if [ -e "$f" ] || [ -L "$f" ]; then ` +
    `stat -c "%f|%s|%Y|%n" "$f"; fi; done`;
  const stdout = await run(script);
  // ...
}
```

The `stat -c` format is doing real work here. `%f` is the raw mode in hex — the same `mode` the sync protocol returns — and `type` is `mode >> 12`, exactly as the library derives it. `%n` comes *last* and the line is split into four parts, so a filename containing a `|` survives the round trip. A filename containing a newline does not; the comment in the source says so explicitly, because that is the one shape this representation cannot carry.

Reads and writes are streams over `cat`:

```typescript
read(filename: string): ReadableStream<Uint8Array> {
  // `cat -- ${escapeArg(filename)}` …
  // The stream only closes once the exit code is known, so
  // "no such file" reaches the caller as an error instead of
  // as an empty file.
}
```

That last sentence is the difference between a panel that says "permission denied" and one that shows an empty file and lets you save over it. The stream holds its close back until `proc.exited` resolves, and a non-zero exit becomes `controller.error(...)` with the device's own stderr.

The cost is stated plainly in the module header and it is worth repeating: sync was a binary protocol on a pooled socket, and this is one shell command per call. Directory listings still cost exactly one round trip — the old way cost one too — but reads and writes are now per-call shell invocations. Slower per call, and the only way to reach `/data` on a production build.

Because every panel holds the *same* `Adb` object, one swap covers the file manager, the text editor, the monitor, logcat, the package manager and the terminal at once. That is what "global root" means here, and it is why the feature could ship in one commit rather than twelve.

The surrounding product decisions are as deliberate as the transport. The menu item reads "Run everything as root" and tries `su` first, so the Magisk permission prompt appears *at the moment the user clicks* rather than out of nowhere. A `root` badge sits next to the app name while it is on, because "is this root?" changes what every command does. A disconnected session turns it off, because the next device must not inherit this one's `su` services. And [`a43cbc2`](https://github.com/tux-dot-fan/webadb-online/commit/a43cbc2) fixes the failure mode of the *previous* menu item: it only appeared when the device said yes, so on a build that refused, it silently vanished — indistinguishable from "nobody checked". Now the app menu always carries a root line once the probe finishes:

```
  possible      🛡 Restart ADB as root        adb root
  already root  🛡 ADB is running as root     already root
  impossible    🛡 Root not available         user build — adbd refuses
                                              to run as root · su present
```

That probe reports whether a `su` binary exists, and it checks *existence only*, via `command -v su`. Running `su -c id` would put a permission prompt on the phone purely to answer a menu question. Naming the difference matters too: "adbd refuses" and "there is no root here" are different situations, and Magisk-style root on a production build is exactly the first one.

## Three attempts at Ctrl+C, and the one that finally worked

Root mode exposed an old bug and then refused to let it go. In a normal terminal, Ctrl+C is a byte written to the tty; the line discipline turns it into SIGINT for the foreground process group. In root mode, `su` was sitting between adbd and the shell, and that broke the geometry the whole mechanism depends on.

**Attempt one** ([`275afe7`](https://github.com/tux-dot-fan/webadb-online/commit/275afe7)): `setsid`. Toybox has shipped `setsid` since Android 9, and with the tty flag it puts the shell in a session of its own and makes it the tty's foreground group, so keyboard signals land where they land in a normal `adb shell`. The awkward part was the flag: it differs by toybox version — `-t` on Android 9, `-c` after that, and `-cc` where the tty has to be taken from su's session — so each form has to be tried with a no-op first, and if none of them work the plain shell runs, which is the old behaviour rather than a worse one.

**Attempt two** ([`e9f2b96`](https://github.com/tux-dot-fan/webadb-online/commit/e9f2b96)): stop guessing about the pty's process-group geometry and deliver the signal directly. The shell writes its pid to `/data/local/tmp/webadb-term-<id>.pid` as it starts — one file per window, so two terminals cannot interrupt each other — and Ctrl+C is *not written to the pty at all*. Instead `interruptTerminal` walks `/proc/<pid>/task/<pid>/children` and sends SIGINT to the shell's descendants, then to the shell itself. That is what a terminal does for you: the command in front dies, the shell prints a fresh prompt, and nothing above it is touched.

**Then the revert** ([`1717a22`](https://github.com/tux-dot-fan/webadb-online/commit/1717a22)): "Both attempts at making Ctrl+C work in root mode made things worse — the last one closed the shell the moment it opened, which is a worse failure than the one it set out to fix." Reverted as asked, with the limitation documented: in root mode Ctrl+C still closes the shell, and reopening the Terminal re-attaches at root.

**The solution that shipped** ([`e34eeda`](https://github.com/tux-dot-fan/webadb-online/commit/e34eeda)) is not a fourth mechanism. It is the removal of one:

> Wrapping the pty's command in `su -c` was the original sin: it makes su the pty's direct child, so the pty's foreground process group is su's and every keyboard signal — Ctrl+C above all — is aimed at su rather than at the shell. su dies, its side of the pty closes, and the whole terminal goes with it.
>
> So the terminal is now the one command root mode does not wrap. The pty is an ordinary `sh -i`, and when root mode is on the Terminal types `su` into it once the shell is up. That is what a person does in `adb shell`, and it puts the root shell where it belongs: a foreground job of a normal shell, which can die without taking the session with it.

The diff in `lib/root-mode.ts` is a single exception carved out of the wrapper:

```typescript
const wrapShell = (service: ShellService): ShellService => ({
  isSupported: service.isSupported,
  spawn: (args, signal) => service.spawn(suArgs(commandText(args)), signal),
  /**
   * The terminal is the one command that is *not* wrapped in su — on
   * purpose.
   * …
   */
  pty: (options) =>
    service.pty!({
      ...options,
      command: commandText(options?.command ?? "sh"),
    }),
});
```

And `components/ShellPanel.tsx` types it, 120 ms after the shell comes up, with the initial command held back to 1200 ms so `su` — and the permission prompt it may raise — lands first:

```typescript
const enc = new TextEncoder();
if (rootMode.active) {
  setTimeout(() => {
    writer.write(enc.encode("su\n")).catch(() => {});
  }, 120);
}
if (initialCommand) {
  setTimeout(() => {
    const cmd = initialCommand + "\n";
    writer.write(enc.encode(cmd)).catch(() => {});
  },
  // Let `su` land (and the permission prompt be answered) first.
  rootMode.active ? 1200 : 120);
}
```

Plain, non-root mode is untouched: the byte goes to the tty exactly as before, because there the line discipline already targets the right group and native behaviour beats an extra round trip.

There is one more piece, and it is the reason a *toggle* is not enough. A pty is fixed at the moment it is opened — the shell is either `sh -i` or `su -c 'sh -i'`, and nothing later changes which. So the terminal that was already running kept its old, unprivileged shell after root mode came on, and the workaround was to close the window and open a new one, which is not something a switch should require. [`84e243a`](https://github.com/tux-dot-fan/webadb-online/commit/84e243a) puts `rootMode.active` into the PTY setup effect's dependencies, so toggling root re-opens the shell on the right side of the line, and the fresh terminal says so:

```
[webadb] root mode — this shell runs as root
```

The file manager gets the same treatment for the same reason: root mode changes what the device will show, so the folder on screen is re-read when it flips. A previous non-root listing can be missing entries that are visible now.

The whole transport is covered by `lib/root-mode.test.ts` — 393 lines, run by `npm test` against a fake device: commands arrive `su -c`-wrapped, a path with a space and one containing `|` survive the round trip, a missing file errors instead of reading as empty, and `restore()` puts the originals back.

## The rest of the day: streaming uploads, a monitor that keeps its data, and a desktop with its own menus

Twenty-three commits is a lot, and a few of the others deserve a paragraph.

**Uploads stopped being memory hogs.** [`e8f4cac`](https://github.com/tux-dot-fan/webadb-online/commit/e8f4cac) is a one-line bug with a large blast radius:

```typescript
const buf = new Uint8Array(await f.arrayBuffer());
```

For a 1 GB file that is a 1 GB allocation in the renderer, plus a second copy on the way into the stream, and that is where the upload dies. `pushFileToDevice` now reads the `File` in 1 MiB slices and feeds them to the sync service as they arrive, so a gigabyte costs the same as a megabyte. The sync protocol already splits the stream into 64 KB packets and the transport chunks those further, so nothing else had to change.

One subtlety in the new code is worth pointing at, because it is the kind of detail that only shows up under failure:

```typescript
} catch (e) {
  // Do not *error* the stream: the sync service would then wait
  // for a response that never comes. Closing it ends the
  // transfer with a truncated file, and the error is raised
  // below instead.
  readError = e;
  controller.close();
  return;
}
```

Erroring a `ReadableStream` mid-transfer leaves the peer waiting for a response that will never arrive. Closing it ends the transfer with a truncated file, and the error is re-raised on the other side of the `await`. The upload card then shows bytes sent, percentage, rate, time left and a Cancel button, and cancelling stops the transfer *and* deletes the half-written file, so the device is not left with a truncated one.

[`57752fd`](https://github.com/tux-dot-fan/webadb-online/commit/57752fd) then made the picker take many files at once. Transfers stay sequential on purpose — the transport is one USB pipe, and running three uploads through it would only make the progress bar lie — but the card shows "2 of 7" beside the file in flight, so a long drop does not look like a stuck one. Cancel means stop the *queue*, not skip this file. And a single failed file does not abandon the batch: it is cleaned up, named in the error banner, and the queue moves on, so the toast can read "Uploaded 2 of 3 files".

**The System Monitor stopped throwing its history away.** The panel showed the last 100 seconds and then discarded it, so there was no way to look at what happened five minutes ago or to hand the numbers to anyone. [`85d039c`](https://github.com/tux-dot-fan/webadb-online/commit/85d039c) now logs every tick — CPU percentages, the memory breakdown, network and disk rates, power draw — capped at 36 000 rows, which is ten hours at one second. The charts keep their own 100-second ring buffer; the log is the session. Export offers a checkbox per dimension, a range defaulting to the whole session with last-1/5/15/60-minute slices, and CSV or JSON. A reading the device could not provide is an empty cell, never a 0 that would read as a real measurement.

Two more System Monitor changes were about *not* asking the device for things. [`6d08f6d`](https://github.com/tux-dot-fan/webadb-online/commit/6d08f6d) split one checkbox into two questions — *Collect* (what the device is asked for) and *Show* (what is drawn) — so the chart can stay out of the way while the export still has the data. It also added CPU frequency per core (from `scaling_cur_freq`, falling back to `cpuinfo_cur_freq`; an offline core is left out rather than reported as 0 MHz, because a 0 MHz core draws a false cliff) and GPU utilisation, which Android has no API for and which therefore comes from vendor sysfs: Adreno's `kgsl-3d0/gpu_busy_percentage`, Mali's `device/utilisation`, and the generic devfreq class.

[`b92794b`](https://github.com/tux-dot-fan/webadb-online/commit/b92794b) added temperatures, and got the units right by inference rather than by asking: most kernels print millidegrees and a few print degrees, so anything ≥ 1000 is millidegrees — no phone runs at 1000 °C and none reports 0.045 °C. Zones are filed under a component by matching the vendor's own zone names ("cpu-1-0", "gpu", "quiet_therm", "pa_therm0"), because a phone can publish thirty zones and the names are the only trustworthy thing about them. Then [`9781b1c`](https://github.com/tux-dot-fan/webadb-online/commit/9781b1c) fixed the list so it stops moving: it had been sorted by temperature, so every tick shuffled it, and finding "what is the battery at" meant re-reading nine rows each time. Zones are now ordered by component and, inside a component, by the kernel's own zone name. A list you are trying to look something up in has to be findable, not ranked.

**The desktop grew its own right-click menus** ([`4f2f42a`](https://github.com/tux-dot-fan/webadb-online/commit/4f2f42a)). In desktop mode the browser's own context menu is wrong: the app already behaves like a window manager, and a native browser menu on top of it breaks the illusion — worse, the menu that shows up is the one users expect to have been replaced, because the Terminal's Copy/Paste belongs to the terminal's own selection. Desktop mode now suppresses the browser menu document-wide and the Shell window provides its own: Copy, Paste, Select All, Clear Screen, font size, theme, Restart Shell. The policy lives in `lib/context-menu-policy.ts` and is worth reading, because every line in it is a trap someone has already hit:

```typescript
export const NATIVE_MENU_SELECTOR =
  "input, textarea, [contenteditable='true'], .allow-native-context-menu";
```

Editable fields keep the browser's native menu, because Cut/Copy/Paste is genuinely the right answer in a textarea. The same exception covers xterm.js' hidden helper textarea — but *excluded* explicitly, because it is not an editable field for the user and the terminal has its own menu. The menu renders through a portal into `<body>`: desktop windows are transformed, and a `position: fixed` child of a transformed element is positioned against that element rather than the viewport, so the menu would drift away from the cursor. And Escape is handled in the capture phase, because xterm.js handles keydown on that textarea in the capture phase and stops the event there — a bubbling listener would never see Escape.

Also shipped: resizable side-by-side panels ([`d8ef07c`](https://github.com/tux-dot-fan/webadb-online/commit/d8ef07c)) via a shared `SplitHandle` whose position comes from the sidebar's *measured* edge through a `ResizeObserver`, so it stays glued to the boundary even when CSS clamps the column; and a quick-command palette editor with syntax highlighting ([`cbe5426`](https://github.com/tux-dot-fan/webadb-online/commit/cbe5426)) using a dependency-free tokeniser in `lib/code-highlight.ts` rather than pulling Prism into the bundle for two languages.

## Chromium reverted the WebUSB reset invalidation — and the reason is ya-webadb's claim path

Upstream, the only Chromium commit in the window that touches WebUSB is a revert, and it is the direct sequel to yesterday's post about the Windows `active_configuration` bug.

[`575f8b0a12`](https://github.com/chromium/chromium/commit/575f8b0a12073538bca35efa80befee7da17b59a), *"Revert 'usb: Invalidate active configuration in UsbDeviceHandle upon ResetDevice'"*, landed on December 4 and removes a feature that had itself already been reverted once:

> This reverts commit 27cf6d8e78135512bed26e09755fe99e97e3b3a4 (crrev.com/c/8279224) and its follow-up default-disable commit 0b21cec08cb8eb08357def94f6cb102d07a13883 (crrev.com/c/8693149). It preserves CreateHandle()'s optional helper parameter in usb_device_handle_usbfs_unittest.cc, which is used by ClaimForwardsAllowUnrestrictedDetach (added in 1c9ae328c70ad).
>
> Reason for revert: kWebUsbResetInvalidatesConfiguration was already disabled by default due to crbug.com/579833799 (invalidating browser active configuration without notifying Blink broke subsequent WebUSB claims and control transfers after Reset()). On Linux, ChromeOS, and Android, the kernel's usb_reset_device() already restores the active configuration, though it still drops usbfs interface claims (crbug.com/580840741, addressed in crrev.com/c/8897209). On macOS, post-reset configuration handling for crbug.com/551668262 will be addressed as part of the native backend migration (crbug.com/40136337).

The history is worth laying out, because the shape of it is the lesson. On October 6, [`27cf6d8e781`](https://github.com/chromium/chromium/commit/27cf6d8e78135512bed26e09755fe99e97e3b3a4) landed the correct-looking fix:

> When a USB device undergoes a bus reset, the hardware returns to the unconfigured state (configuration 0). Previously, UsbDeviceHandle did not update the active configuration on UsbDevice or clear its claimed interfaces upon reset. On a multi-configuration device, this allowed subsequent interface operations to validate against stale configuration metadata and potentially bypass protected interface blocklists.

The reasoning is sound and the security concern is real. The bug is that the browser process and the renderer were not told the same thing. Blink's `USBDevice::AsyncReset` — in `third_party/blink/renderer/modules/webusb/usb_device.cc` — resolves the promise and moves on:

```cpp
void USBDevice::AsyncReset(ScriptPromiseResolver<IDLUndefined>* resolver,
                           bool success) {
  MarkRequestComplete(resolver);
  device_state_change_in_progress_ = false;

  if (success) {
    resolver->Resolve();
  } else {
    resolver->RejectWithDOMException(DOMExceptionCode::kNetworkError,
                                     "Unable to reset the device.");
  }
}
```

It never touches `configuration_index_`, and it never clears `claimed_interfaces_`. So after a reset, the browser process believed the device was in configuration 0 with no interfaces claimed, while Blink still believed it was in configuration N with the ADB interface claimed. Then [`0b21cec08cb8`](https://github.com/chromium/chromium/commit/0b21cec08cb8eb08357def94f6cb102d07a13883) default-disabled the feature three weeks later, with the clearest bug report of the three:

> blink::USBDevice::AsyncReset() does not update configuration_index_ or claimed_interfaces_ in the renderer. After device.reset(), DeviceImpl rejects subsequent claimInterface() and controlTransferIn()/controlTransferOut() calls because GetActiveConfiguration() is null, while selectConfiguration() short-circuits in Blink and close()/open() does not refresh the active configuration, leaving the device unusable across all tabs until replugged.

"leaving the device unusable across all tabs until replugged" is the sentence that matters for this blog, because *all tabs* includes every tab that has the device open, and the recovery path — replugging — is not available to someone using a phone on a desk.

And now the December 4 revert does something subtler than a default-disable: it removes the feature entirely, and it removes the *feature flag* with it. `services/device/public/cpp/device_features.cc` loses the `BASE_FEATURE(kWebUsbResetInvalidatesConfiguration, ...)` declaration, `usb_device_handle_usbfs.cc` loses the include, and `ResetDevice()` goes back to its pre-October shape:

```diff
-  // A bus reset returns the device to an unconfigured state (config 0) and
-  // releases all claimed interfaces. Interfaces are intentionally not
-  // reclaimed; callers must select a configuration and claim interfaces again.
+  // TODO(reillyg): libusb releases interfaces before and then reclaims
+  // interfaces after a reset. We should probably do this too or document that
+  // callers have to call ClaimInterface as well.
   int rc = HANDLE_EINTR(ioctl(fd_.get(), USBDEVFS_RESET, nullptr));
   if (rc) {
     USB_PLOG(DEBUG) << "Failed to reset the device";
+    return false;
   }
-  return rc == 0;
+  return true;
```

The macOS side loses more: `UsbDeviceHandleImpl::ResetDeviceComplete` is deleted outright, along with the `claimed_interfaces_` release-on-the-blocking-thread dance and the `device_->ActiveConfigurationChanged(0)` call that told the device layer the configuration had changed.

**Why webadb cares.** ya-webadb's claim path lives in `libraries/adb-daemon-webusb/src/device.ts`:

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
    // …
}
```

Every one of the moving parts in the Chromium bug report shows up in that code. `this.#raw.configuration` is Blink's `configuration` getter, which returns `configurations_[configuration_index_]` — and `configuration_index_` is exactly what `AsyncReset` does not update. So after a reset, Blink still reports the *old* configuration value, the `!==` comparison is false, `selectConfiguration()` is skipped — and Blink's own `selectConfiguration` would have short-circuited anyway (`if (configuration_index_ == configuration_index) return ToResolvedUndefinedPromise(...)`). Then `claimInterface()` is sent to a browser process whose `GetActiveConfiguration()` is null, and it is rejected. That rejection surfaces as a `NetworkError`, which ya-webadb maps to `DeviceBusyError` — the wrong verdict entirely, because the device is not busy, it is in a state the browser and the renderer disagree about.

The December 4 revert removes that whole class of failure by restoring the invariant: after a reset, the browser process and Blink both still say "configuration N, interface claimed". The kernel's own `usb_reset_device()` restores the active configuration on Linux, ChromeOS and Android, so the hardware and the browser agree; what remains is the interface-claim question (crbug.com/580840741), which Chromium is handling separately in crrev.com/c/8897209.

webadb does not call `device.reset()` anywhere — the upstream library has no reset path — so there is no bug to fix on our side today. The value of the revert is that it removes a trap the next WebUSB-based transport could fall into, and it is a good illustration of the general rule this blog keeps arriving at: **a browser-side state change that is not mirrored into Blink is not a state change, it is a desynchronisation**, and the symptom it produces (a claim that is rejected for reasons the caller cannot see) is indistinguishable from the device being busy.

## Chrome 160 is on Beta, and DevTools is learning to look once

Chrome 160 was promoted to Beta on December 2 as `160.0.8195.7`, and the Chrome for Testing channel table now reads:

```
Stable 158.0.8127.107
Beta   160.0.8195.7
Dev    161.0.8198.0
Canary 161.0.8200.0
```

Chrome 159 went to early stable on desktop on December 2 (`159.0.8154.58`/`.59` for Windows and Mac) and to stable on iOS (`159.0.8154.57`), with full desktop stable scheduled for December 8; Chrome 160's release notes give a scheduled stable release of January 5, 2027. That makes the two WebTransport features this blog has been tracking for a week — `WebTransport.getStats()` and the structured-clonable `WebTransportError` — a dated, frozen contract on a shipping channel rather than a proposal on a branch.

The DevTools frontend had a busy December 4, and two of its commits are worth naming for different reasons. The first is a security one: [`bbce2cbcd6`](https://github.com/ChromeDevTools/devtools-frontend/commit/bbce2cbcd6), *"Enforce origin locks in recording tools and V1 AccessibilityAgent"*, adds `OriginLockCapability` checks to `RunLighthouseTool` and `RecordPerformanceTraceTool`, blocking uninitialised, opaque, imported (`SecurityOrigin.isImported()`), cross-origin and sandboxed targets. In the V1 `AccessibilityAgent`, the live document origin is now verified against the report origin both before *and after* `pushNodeByPathToFrontend()` in `#resolvePathToNode()` — checking only before would leave a window in which the live target could change underneath the resolution.

The second is an efficiency one, and it continues a thread from the past two posts. [`a610654f78`](https://github.com/ChromeDevTools/devtools-frontend/commit/a610654f78), *"AI: Add single-pass element visibility guidance to styling skill"*, is about the agent's context budget again:

> When investigating why an element or media asset is hidden, AI Assistance V2 often spent multiple `executeJavaScript` turns stepping up parent elements and sometimes called `document.elementFromPoint()` or `document.elementsFromPoint()`, which trigger side-effect permission prompts.

The fix teaches one pass instead of many: `checkVisibility()`, viewport bounds, a full ancestor walk to `document.body`, and `naturalWidth`/`videoWidth` checks for broken `<img>`/`<video>`. And it draws a hard line the tool was previously crossing:

> Replace the `document.elementsFromPoint(x, y)` recommendation in `ExecuteJavaScriptTool` with sibling/`getBoundingClientRect()` inspection and an explicit ban on `elementFromPoint()`…

because Blink's IDL does not mark `elementFromPoint()` or `elementsFromPoint()` as `[Affects=Nothing]`, which means those calls pop a permission prompt the agent did not ask for and cannot answer. The net skill size grows by only +121 characters, because the ten-line layout example that checked only the immediate `$0.parentElement` was removed in the same change. Same discipline as the `null` and `CSSStyleDeclaration` fixes from two posts ago: teach the right move in the message, and never make the model discover the boundary by failing.

The chrome-devtools-mcp server, which Simon Chan has been porting into a browser tab, shipped its own batch. [`f1b1719a52`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/f1b1719a52) adds element-scoped accessibility snapshots — `take_snapshot` now accepts an optional Puppeteer selector and filters the full-page snapshot to that subtree, which is the same "give me the part I care about" move the logcat panel's chip filters make on the device side. [`935322d4f5`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/935322d4f5) replaces three reconstructed "new document vs same-document" event pairings with dedicated navigation events, because the old latch was order-dependent: *"it assumes the two events land back to back, so any event in between desynchronises it."* And [`8b1b4a00cb`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/8b1b4a00cb) fixes a timer that was created inside a Promise executor and never cleared, so the success path always left a pending deadline — with the honest message that `isError: true` plus "Timeout installing extension" told the caller the install failed when all we know is that the server stopped waiting.

## What this means for webadb.online

**Root mode is the largest capability change this project has shipped, and it is worth naming what it enables.** Until now, webadb on a production phone could see exactly what the `shell` user can see: `/sdcard`, the app directories, the logcat buffer. With root mode on, the same panels — File Manager, Text Editor, System Monitor, Logcat, the package manager — reach `/data`, and they all reach it at once, because the switch swaps a service rather than setting a flag. On a Magisk phone that is the difference between a file browser and a real device manager. The implementation is 316 lines in one file with no new dependencies and a 393-line test against a fake device, which is the ratio we want.

**The Ctrl+C episode is the most reusable thing in that work, and it is not the mechanism.** Three attempts at process-group surgery failed, and the fix was to stop trying to be clever and do what a person does in `adb shell`: open a normal shell and type `su` into it. The general lesson for anything we build on top of a pty is that **when a wrapper sits between the terminal and the shell, the wrapper becomes the signal target**, and no amount of `setsid` flags or `/proc` walks fixes that reliably. The correct move is to not put the wrapper there.

**The Chromium revert removes a trap rather than fixing a bug we had.** webadb never calls `device.reset()`, so nothing changes for users today. But the shape of the failure — Blink thinks configuration N, the browser process thinks configuration 0, the claim is rejected, and the error arrives as "device busy" — is precisely the failure mode the Dec 2 post described from the Windows side. It is now clear that Chromium has two places where "which configuration is this device in" lives, and that a change to one without the other is a desynchronisation rather than a fix. The December 4 revert puts them back in agreement. If we ever want to exercise a device reset from the browser, that CL is the prior art to read first.

**The Chrome 160 Beta promotion turns the WebTransport surface into something we can plan against.** `WebTransport.getStats()` gives round-trip time, an estimated sending rate, and expired/lost/dropped datagram counts on a live connection; the `WebTransportError` now carries the full unsigned-long stream error code end to end and is structured-clonable. For an ADB-over-network transport that means the failure path stops being "the promise rejected" and becomes "the connection died with error code N, having lost 3 datagrams" — which is the difference between a bug report and a diagnosis. Both are on Beta as of December 2, and Chrome 160 reaches stable on January 5, 2027.

**And nothing moved in `ya-webadb` itself.** The upstream repository's last commit is still [`a62aacc`](https://github.com/yume-chan/ya-webadb/commit/a62aacc210897b2f1bc3fb2270b94ec033b45575) from November 20 — *"feat(scrcpy): add UHID manager (#880)"* — with no commits since. On npm, `@yume-chan/adb-daemon-webusb` is still at `3.0.0-beta.5` (published November 6), and `latest` still points at the 2.x line. Our lockfile is on `^3.0.0-beta.1`. There is no release to move to and nothing to upgrade.

---

*Sources for this post: webadb.online commits [`2849a0e`](https://github.com/tux-dot-fan/webadb-online/commit/2849a0ea8c40f1e1e78377a12d1e9ee59757e98e), [`a43cbc2`](https://github.com/tux-dot-fan/webadb-online/commit/a43cbc2), [`275afe7`](https://github.com/tux-dot-fan/webadb-online/commit/275afe7), [`e9f2b96`](https://github.com/tux-dot-fan/webadb-online/commit/e9f2b96), [`1717a22`](https://github.com/tux-dot-fan/webadb-online/commit/1717a22), [`e34eeda`](https://github.com/tux-dot-fan/webadb-online/commit/e34eeda), [`84e243a`](https://github.com/tux-dot-fan/webadb-online/commit/84e243a), [`e8f4cac`](https://github.com/tux-dot-fan/webadb-online/commit/e8f4cac), [`57752fd`](https://github.com/tux-dot-fan/webadb-online/commit/57752fd), [`6d08f6d`](https://github.com/tux-dot-fan/webadb-online/commit/6d08f6d), [`b92794b`](https://github.com/tux-dot-fan/webadb-online/commit/b92794b), [`9781b1c`](https://github.com/tux-dot-fan/webadb-online/commit/9781b1c), [`85d039c`](https://github.com/tux-dot-fan/webadb-online/commit/85d039c), [`4f2f42a`](https://github.com/tux-dot-fan/webadb-online/commit/4f2f42a), [`d8ef07c`](https://github.com/tux-dot-fan/webadb-online/commit/d8ef07c), [`cbe5426`](https://github.com/tux-dot-fan/webadb-online/commit/cbe5426); `lib/root-mode.ts`, `lib/root-mode.test.ts`, `lib/context-menu-policy.ts`, `lib/code-highlight.ts`, `components/ShellPanel.tsx`, `components/FileManagerPanel.tsx`, `components/SplitHandle.tsx`, `components/SystemMonitorPanel.tsx`; Chromium commits [`575f8b0a12`](https://github.com/chromium/chromium/commit/575f8b0a12073538bca35efa80befee7da17b59a), [`27cf6d8e781`](https://github.com/chromium/chromium/commit/27cf6d8e78135512bed26e09755fe99e97e3b3a4), [`0b21cec08cb8`](https://github.com/chromium/chromium/commit/0b21cec08cb8eb08357def94f6cb102d07a13883) and `third_party/blink/renderer/modules/webusb/usb_device.cc`; `yume-chan/ya-webadb` `libraries/adb-daemon-webusb/src/device.ts` and `libraries/adb/src/service/subprocess/utils.ts`; devtools-frontend commits [`bbce2cbcd6`](https://github.com/ChromeDevTools/devtools-frontend/commit/bbce2cbcd6), [`a610654f78`](https://github.com/ChromeDevTools/devtools-frontend/commit/a610654f78); chrome-devtools-mcp commits [`f1b1719a52`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/f1b1719a52), [`935322d4f5`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/935322d4f5), [`8b1b4a00cb`](https://github.com/ChromeDevTools/chrome-devtools-mcp/commit/8b1b4a00cb); Chrome for Testing `last-known-good-versions.json`; Chrome 160 release notes on chromestatus.com. The weekly Chrome Direct Sockets / Origin Trial scan was skipped — it runs on Mondays.*
