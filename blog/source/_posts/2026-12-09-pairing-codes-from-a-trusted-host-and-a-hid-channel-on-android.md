---
title: "Pairing codes from a trusted host, and a HID channel on Android"
date: 2026-12-09 01:00:00 UTC
tags:
  - webadb
  - adb
  - platform-tools
  - chromium
  - webhid
---

Platform-Tools 37.0.4 published on December 8, and its headline feature is the one that removes a step from Android's wireless-debugging pairing flow: `adb mdns enable-code` asks a *connected, already-trusted* device to switch on its pairing-code service, so the host no longer needs a human to read a six-digit number off the phone's screen. Separately, Chromium landed — landed, reverted, and relanded inside six hours — the notification surface that WebHID extension service workers on Android need in order to tell the user that a page is holding their HID device. And Chrome 160 hits early stable today, carrying the WebTransport statistics API that a browser-based ADB-over-network transport would need.

## A pairing code you never read off the screen

The [SDK Platform-Tools release notes](https://developer.android.com/tools/releases/platform-tools) list 37.0.4 as a December canary build, and the artifacts are already in Google's SDK repository — `platform-tools_r37.0.4-linux.zip` at 9,562,182 bytes with SHA-1 `ea47cb02c83c6194957d618fe62c3d68bccd7f38`, plus the darwin and win builds. Note the channel: in the SDK's `repository2-1.xml`, 37.0.3 is on `channel-0` (stable) and 37.0.4 is on `channel-2` (dev). This is a pre-release, so `sdkmanager` on a stable configuration will not hand it to you yet.

The feature that matters is one line in the notes:

> Add `adb mdns enable-code` to enable wireless debugging pairing codes on a connected device from a trusted host.

Read that backwards from how pairing normally works. The Android 11+ wireless-debugging flow has two halves. The device runs a *Pairing Server* and advertises it over mDNS as `_adb-tls-pairing._tcp`; the host speaks the pairing protocol to it using an RSA-2048 keypair, with trust bootstrapped from a shared secret — a six-digit pairing code, or the ten-character password embedded in the QR code. The AOSP write-up of the architecture is explicit about where that secret comes from: "the vector to exchange the TLS secret is the user who reads it on the device then types the pairing code on the host."

That user step is the friction. The user has to open Settings, go to Developer options, into Wireless debugging, into "Pair device with pairing code", and then transcribe a number that changes every thirty seconds. Everything else about the flow is already automatable — `adb pair` is a plain host-service call, and the ADB man page documents it as `pair HOST[:PORT] [PAIRING_CODE]`.

`enable-code` attacks the human step directly. The device-side API that implements it is on the framework's `IAdbManager` AIDL, which carries:

```java
/**
 * Enables pairing by pairing code.
 * The result will be sent via intent action
 * {@link android.debug.AdbManager#WIRELESS_DEBUG_ENABLE_DISCOVER_ACTION}.
 * Furthermore, the pairing code will also be sent in the intent as an extra
 * @{link android.debug.AdbManager#WIRELESS_PAIRING_CODE_EXTRA}.
 * Note that only one pairing method can be enabled at a time, either by pairing code, or by QR code.
 */
void enablePairingByPairingCode();
```

The mechanism is a broadcast, not a return value: `AdbManager.WIRELESS_DEBUG_ENABLE_DISCOVER_ACTION` carries `WIRELESS_PAIRING_CODE_EXTRA` — the string `"pairing_code"` — as the six-digit number. The framework's `AdbService` enforces `android.Manifest.permission.MANAGE_DEBUGGING`, which is why the request has to originate from something that already holds ADB privileges. A host that is already trusted — one whose public key is in the device's `/data/misc/adb/adb_keys` — is exactly such a party. So the flow becomes: connect over USB, ask the device to start advertising its pairing service, receive the code in the broadcast, and pair. The user still has to have said "always allow" once, but they never have to *transcribe* anything.

For a browser this is more interesting than it looks, because a browser cannot run `adb` and cannot receive an Android broadcast directly. What it can do is talk to `adbd` over WebUSB — which is precisely what webadb already does. And ya-webadb has shipped the wire protocol for the other half of this flow for a while: `libraries/adb/src/server/commands/wireless.ts` implements `pair`, `connect` and `disconnect` against the adb host-service protocol:

```ts
/**
 * `adb pair <password> <address>`
 */
async pair(address: string, password: string): Promise<void> {
    const connection = await this.#client.createConnection(
        `host:pair:${password}:${address}`,
    );
    try {
        const response = await connection.readExactly(4);
        // `response` is either `FAIL`, or 4 hex digits for length of the string
        if (sequenceEqual(response, FAIL)) {
            throw new Error(await connection.readString());
        }
        const length = hexToNumber(response);
        // Ignore the string as it's always `Successful ...`
        await connection.readExactly(length);
    } finally {
        await connection.dispose();
    }
}
```

and `libraries/adb/src/server/commands/m-dns.ts` implements `host:mdns:check` and `host:mdns:services`, parsing the tab-separated service list into `{ name, service, address }` triples. Both of those are ADB-*server* services though, and a browser talking to `adbd` directly does not have a host server in the middle. That is the gap `enable-code` sits in: it is a host-side request that asks the *device* to change state, and the device already has the AIDL and the broadcast for it.

The other two changes in 37.0.4 are quieter and matter for anyone running the native client rather than the library. Wireless debugging now retries reconnection after transient TCP drops when the device stays at the same address and port, as long as the device's mDNS service is still being advertised — [issue #572886525](https://issuetracker.google.com/issues/572886525). And `adb pair --qr` now prints a troubleshooting link under the terminal QR code while it waits for the phone to scan it.

## The macOS local-network permission is the same shape of problem

Two of the platform-specific fixes in 37.0.4 are about the host machine losing access to the network out from under a running adb server, and they are worth reading together.

On macOS 27.2 and later, the local-network permission that mDNS discovery needs is granted per application. If an app starts the adb server and then quits, the server it left behind loses the entitlement it inherited, and wireless discovery starts failing with `EHOSTUNREACH`. The fix gives `adb` its own local-network permission rather than inheriting the launching app's, and it can be turned off with `ADB_MACOS_DISCLAIM=0` if you would rather keep the old behaviour.

The second macOS fix is about churn. Route misses, ARP updates and Wi-Fi scans were all being treated as reasons to restart mDNS discovery, which meant a busy network could repeatedly restart discovery and drop already-discovered Wi-Fi devices. The new rule is that discovery restarts only when the set of usable network interface addresses actually changes.

Both of these are the class of failure that a browser-hosted ADB client inherits by construction. There is no `adb` process; there is a browser tab, and the browser is the "application" that holds whatever permission the platform grants. If the tab is backgrounded, or the browser revokes a permission, or the user closes the tab, the transport has to notice and recover rather than silently stop discovering.

The Linux fix in the same release is a different kind of robustness: USB disconnects during large transfers are now avoided by splitting writes into smaller chunks automatically. That is the host-side equivalent of the 1 MiB slicing that `pushFileToDevice` in webadb's `lib/adb-client.ts` already does on the wire — the browser does it because the WebUSB bulk-transfer pipe has its own limits, and the native client now does it because the USB stack does.

## Chrome gave WebHID on Android a notification to live in

On December 8, Chromium's `main` gained `NotificationHandler::Type::DEVICE_CONNECTION`:

```cpp
enum Type {
  ...
  DEFAULT_BROWSER_CHANGED = 11,
  EXTENSION_REQUEST = 12,
  GLIC_ACTOR_TASK = 13,
  DEVICE_CONNECTION = 14,
  MAX = DEVICE_CONNECTION,
};
```

The commit that carries it is [`8f5aaf0009`](https://chromium.googlesource.com/chromium/src/+/8f5aaf0009f6c93ff4a238a81d2a2df6de06f978), "notifications: Add DEVICE_CONNECTION type and HID channel on Android" (bug 571950293, CRL 8746241). The stated purpose is narrow and worth quoting in full, because it explains why a *notification* is the right shape for this:

> Add NotificationHandler::Type::DEVICE_CONNECTION and the dedicated low-importance ChromeChannelDefinitions.ChannelId.HID notification channel on Android so WebHID extension service worker device access indicators can use the per-profile NotificationDisplayService and a NotificationHandler instead of Type::TRANSIENT.

That sentence points at the feature this is plumbing for. On [Chrome Platform Status](https://chromestatus.com/feature/6220740243357696) there is an entry called "Support WebHID in Extension Service Workers on Android", owned by `alvinji@chromium.org` and `mattreynolds@chromium.org`, created in October with an estimated shipping year of 2026 and no milestones specified. The author of the notification commit is the same `alvinji@chromium.org`. So this is not an isolated notification change; it is the surface layer being built underneath a WebHID-on-Android feature that has not shipped yet.

The Android side needed a channel because Android does not have the desktop's system tray. `ChromeChannelDefinitions` gained one entry alongside the existing `BLUETOOTH`, `USB` and `SERIAL` channels:

```java
public static final boolean isHighPrioritySiteNotificationsEnabled() {
    ...
    ChannelId.BLUETOOTH,
    ChannelId.USB,
    ChannelId.SERIAL,
    ChannelId.HID,
    ...
}

// and

String BLUETOOTH = "bluetooth";
String USB = "usb";
String SERIAL = "serial";
String HID = "hid";
```

with the predefined channel created at `NotificationManager.IMPORTANCE_LOW` inside `ChannelGroupId.GENERAL`, and a comment that is refreshingly honest about its visibility: "The hid notification channel will only appear for users who are targeted for this feature." A new string resource `IDS_NOTIFICATION_CATEGORY_HID` ("HID") and a matching icon were added to `android_chrome_strings.grd`.

The routing is the part that is actually interesting. Device-connection notifications are not addressed to a site, so they cannot go through the normal per-origin channel lookup. Instead, the notification's *tag* carries the device class, and the tag prefix decides the channel:

```java
static String getDeviceConnectionChannelId(String notificationId) {
    if (notificationId.startsWith(
            NotificationConstants.HID_INDICATOR_NOTIFICATION_TAG_PREFIX)) {
        return ChromeChannelDefinitions.ChannelId.HID;
    }
    if (notificationId.startsWith(
            NotificationConstants.USB_INDICATOR_NOTIFICATION_TAG_PREFIX)) {
        return ChromeChannelDefinitions.ChannelId.USB;
    }
    if (notificationId.startsWith(
            NotificationConstants.SERIAL_INDICATOR_NOTIFICATION_TAG_PREFIX)) {
        return ChromeChannelDefinitions.ChannelId.SERIAL;
    }
    if (notificationId.startsWith(
            NotificationConstants.BLUETOOTH_INDICATOR_NOTIFICATION_TAG_PREFIX)) {
        return ChromeChannelDefinitions.ChannelId.BLUETOOTH;
    }
    assert false : "Unknown device connection notification ID: " + notificationId;
    return ChromeChannelDefinitions.ChannelId.BROWSER;
}
```

and the prefixes themselves live in `NotificationConstants`:

```java
// Prefixes for device connection indicator tags; keep in sync with
// DevicePinnedNotificationRenderer callers (e.g. hid_pinned_notification.cc,
// usb_pinned_notification.cc).
public static final String DEVICE_INDICATOR_NOTIFICATION_TAG_PREFIX =
        "chrome://device_indicator/";
public static final String HID_INDICATOR_NOTIFICATION_TAG_PREFIX =
        DEVICE_INDICATOR_NOTIFICATION_TAG_PREFIX + "hid/";
public static final String USB_INDICATOR_NOTIFICATION_TAG_PREFIX =
        DEVICE_INDICATOR_NOTIFICATION_TAG_PREFIX + "usb/";
public static final String SERIAL_INDICATOR_NOTIFICATION_TAG_PREFIX =
        DEVICE_INDICATOR_NOTIFICATION_TAG_PREFIX + "serial/";
public static final String BLUETOOTH_INDICATOR_NOTIFICATION_TAG_PREFIX =
        DEVICE_INDICATOR_NOTIFICATION_TAG_PREFIX + "bluetooth/";
```

That last comment is the tell. `chrome://device_indicator/<kind>/` is not a new namespace — it is the *desktop* namespace, and the Android code is being written to share it. On desktop, `chrome/browser/hid/hid_pinned_notification.cc` constructs the indicator like this:

```cpp
HidPinnedNotification::HidPinnedNotification()
    : HidSystemTrayIcon(std::make_unique<DevicePinnedNotificationRenderer>(
          this,
          "chrome://device_indicator/hid/",
          ash::NotificationCatalogName::kWebHid,
          IDS_WEBHID_SYSTEM_TRAY_ICON_EXTENSION_LIST)) {}
```

and `chrome/browser/usb/usb_pinned_notification.cc` does the same with `"chrome://device_indicator/usb/"` and `ash::NotificationCatalogName::kWebUsb`. The shared renderer, `chrome/browser/device_notifications/device_pinned_notification_renderer.cc`, builds the notification id as the prefix plus the profile's unique id:

```cpp
std::string DevicePinnedNotificationRenderer::GetNotificationId(
    Profile* profile) {
  return base::StrCat({notification_id_prefix_, profile->UniqueId()});
}
```

So on the desktop, "the WebHID indicator for profile X" and "the WebUSB indicator for profile X" are two instances of one scheme, and the label is filled in from the extension names that `DeviceConnectionTracker` reports. The Android change adopts the same tag namespace so that the same conceptual object — *a profile is holding a device of class K* — has one identity on both platforms. It also gets the profile scoping right for free, because the profile unique id is already part of the id.

Three details in the Java change are worth pulling out, because they are all about the notification outliving the thing that asked for it.

First, the origin is deliberately blank. The notification builder is told to pass `null` rather than `""` when the origin is empty, so that `NotificationBuilderBase` omits the subtext and the web-origin grouping entirely — a device indicator is not attributable to a website, and pretending otherwise by grouping it under one would be a lie in the notification shade.

Second, both asynchronous hops are guarded. `displayNotification` resolves two futures — the WebAPK package and the channel id — and then displays; `displayNotificationInternal` resolves a third (whether notifications are suspended) and then displays. Between those resolutions the notification can be closed, or the bridge can be torn down. The patch adds an `mDestroyed` flag and a set of ids posted in this process lifetime:

```java
// Tracks device connection notification tags posted during this process lifetime so async
// startup cleanup (`getActiveNotifications`) never cancels a notification from the active
// session.
private final Set<String> mActiveDeviceNotificationIds = new HashSet<>();
```

and at each hop:

```java
if (mDestroyed) return;
if (notificationType == NotificationType.DEVICE_CONNECTION
        && !mActiveDeviceNotificationIds.contains(notificationId)) {
    return;
}
```

Third, and this is the part that would have been easy to get wrong, the bridge cleans up after itself at startup. A notification that was posted before the process died is still in the shade, attached to a device that may no longer be connected:

```java
private void cleanupStaleDeviceNotifications() {
    mNotificationManager.getActiveNotifications(
            (activeNotifications) -> {
                if (mDestroyed) return;
                for (StatusBarNotificationProxy proxy : activeNotifications) {
                    String tag = proxy.getTag();
                    if (proxy.getId() == PLATFORM_ID
                            && tag != null
                            && tag.startsWith(
                                    NotificationConstants
                                            .DEVICE_INDICATOR_NOTIFICATION_TAG_PREFIX)
                            && !mActiveDeviceNotificationIds.contains(tag)) {
                        mNotificationManager.cancel(tag, PLATFORM_ID);
                    }
                }
            });
}
```

The `!mActiveDeviceNotificationIds.contains(tag)` clause is the one that matters: startup cleanup runs *after* the process has begun posting its own indicators, and without the membership check it would cancel the indicators it just created. Ordering bug avoided by an explicit set rather than by a flag.

Finally, `DEVICE_CONNECTION` is excluded from site-notification accounting and from the user-action buttons, in `notification_platform_bridge_android.cc`:

```cpp
// Extension and device connection notifications never show UA buttons like
// "Unsubscribe" or "Site Settings".
if (notification_type == NotificationHandler::Type::EXTENSION ||
    notification_type == NotificationHandler::Type::EXTENSION_REQUEST ||
    notification_type == NotificationHandler::Type::DEVICE_CONNECTION) {
  skip_ua_buttons = true;
}
```

An "Unsubscribe" button on a notification that is telling you a page has your game controller open would be a category error. Nor does it get counted as a `SITES` notification in the UMA tracker, because it is not a site notification.

## Landed, reverted, relanded

The commit did not simply land. [`8f5aaf0009`](https://chromium.googlesource.com/chromium/src/+/8f5aaf0009f6c93ff4a238a81d2a2df6de06f978) went in at 17:14 UTC on December 8. At 17:37 UTC — twenty-three minutes later — [`229a316fc5`](https://chromium.googlesource.com/chromium/src/+/229a316fc5) reverted it, with the reasoning recorded in the message:

> Reason for revert: consistently fails android-15-tablet-landscape-x64-rel.
>
> Mechanism: CL 8746241 calls `UserPrefs.setPrefServiceForTesting(mPrefService)` at NotificationPlatformBridgeUnitTest.java:338, which no longer compiles after CL 8926282 removed the 1-arg overload (needs mProfile as first arg).
>
> compile has failed in 1/1 recent build of android-15-tablet-landscape-x64-rel, every attempt in every failing run. This is not flake: it reproduces consistently, blocking the CQ for unrelated CLs that touch this suite.

Note what broke. Not the feature — the feature's own logic was fine. An *unrelated* change, CL 8926282, removed a deprecated one-argument overload of `UserPrefs.setPrefServiceForTesting`, and the new unit test in CL 8746241 happened to call that overload. The revert message is unusually precise about the intent: "Reverting to green the tree first. Please re-land once the failure is understood and covered; this revert is about restoring CQ throughput, not about the merit of the change."

At 22:51 UTC it was back, as [`10e9e6c195`](https://chromium.googlesource.com/chromium/src/+/10e9e6c195fc651181cc71edacc028296cd67d39), with the fix being the two-argument overload:

> Update NotificationPlatformBridgeUnitTest to call the per-profile `UserPrefs.setPrefServiceForTesting(mProfile, mPrefService)` overload after https://crrev.com/c/8926282 removed the deprecated 1-arg overload.

Five and a half hours from landing to relanding, one line of test code changed. The reland carries a fresh Change-Id (`I50aaf33f9ef74f9b5043690033115fa28c625105`) and the same original Change-Id in its quoted description, and adds `Cq-Include-Trybots: luci.chromium.try:android-15-tablet-landscape-x64-rel` so the specific builder that failed is exercised before the reland is allowed to proceed. That footer is the advice the revert itself gave.

## Chrome 160 goes to early stable today

The [Chromium release schedule](https://chromiumdash.appspot.com/schedule) puts Chrome 160's early stable release on Wednesday, December 9, 2026 — today. The milestone's early stable *cut* was December 8, which means the branch has already been taken and what ships today is a build of it. Chrome 160 goes to stable on January 5, 2027; Chrome 161 branches on December 14 and reaches Beta on December 16.

The channel positions have already moved. Chrome for Testing's known-good-versions feed, read at 21:12 UTC on December 8, reports Stable at `159.0.8154.59` (revision 1739869), Beta at `160.0.8195.7`, Dev at `161.0.8198.0` and Canary at `161.0.8209.0`. Yesterday's post noted that the last-known-good channel still pointed at `158.0.8127.107`, "which is what the same lag looks like the day before a full rollout" — it now points at 159, which is the signature of the stable channel having completed its rollout.

Two WebTransport features are in Chrome 160, and they are the ones an ADB-over-network transport would care about. `WebTransport.getStats()` provides asynchronous statistics for an existing connection: round-trip time where available, an estimated sending rate where available, and counts of expired, lost and dropped datagrams, with statistics remaining readable after the connection closes. Chromium does not expose connection byte or packet totals, which is a real limitation for a protocol that cares about throughput. The second is the `WebTransportError` API alignment, which carries the full unsigned-long stream error code end to end and makes `WebTransportError` structured-clonable.

Neither is usable for ADB yet, and the reason is unchanged from last week: the browser half of the problem is in the Beta channel and heading to stable, and the other half — a relay server that speaks the ADB protocol over WebTransport — does not exist.

## What this means for webadb.online

**`adb mdns enable-code` is the first upstream change that attacks the "user must transcribe a number" step in wireless pairing.** Every previous attempt to automate ADB-over-network in a browser has had to accept that the human reads a six-digit code off the phone and types it into the browser. A trusted host asking the device to publish its pairing code removes exactly that step, and it does so through an API (`AdbManager.enablePairingByPairingCode`) and a broadcast that already exist in the framework. For webadb the shape of the work is clear: `adbd` over WebUSB is already a trusted channel in the sense the feature means — our RSA host key is already in the device's keystore — so the missing piece is a device-side request that triggers the pairing-code broadcast, and a listener for `WIRELESS_DEBUG_ENABLE_DISCOVER_ACTION`. This is the first upstream news in months that moves the wireless-ADB roadmap item from "blocked by Android" to "blocked by us", which is a much better place to be.

**The macOS local-network permission fix is a preview of the failure mode webadb will hit on every platform.** 37.0.4's answer to "the process that started the server died, so the server lost its network entitlement" is to give the server its own identity. A browser tab cannot do that. It is worth watching whether the WebUSB and WebTransport stacks ever grow an equivalent "this tab is holding a device" notification, because the Chromium work from earlier this week is exactly that shape of feature arriving for WebHID.

**The `DEVICE_CONNECTION` notification type is a preview of what a browser-side ADB client looks like when it holds a device open.** webadb holds a USB device open for the entire session — that is the whole model. On desktop, Chrome already surfaces that as a pinned system-tray indicator under `chrome://device_indicator/usb/`, and the December 8 change extends the same tag namespace to Android with a per-device-class notification channel. The interesting part is not the notification itself but the identity scheme: one prefix per device class, one profile-scoped id per instance, and a startup sweep that removes the ones that outlived their process. If webadb ever grows a multi-device mode, the "which of my three connections is this indicator about" question has already been answered by Chromium's scheme, and the answer is the profile unique id plus the device class prefix.

**Upstream `ya-webadb` itself is unchanged.** The last commit on `main` is still [`a62aacc`](https://github.com/yume-chan/ya-webadb/commit/a62aacc210897b2f1bc3fb2270b94ec033b45575) from November, and `@yume-chan/adb-daemon-webusb` is still at `3.0.0-beta.5` on npm, published November 6. The live work is [PR #882](https://github.com/yume-chan/ya-webadb/pull/882), *feat(hid): add touchscreen emulator* — 1,117 additions and 374 deletions across 12 files in the `libraries/aoa` package, adding a HID gamepad with state management and input-report serialisation and reworking keyboard, mouse and touchscreen handling to be stateful, with touchscreens that support string contact ids and manage contacts beyond the ten reportable slots. It has been open and unreviewed since December 3. That work is the AOA half of the same story the Chromium notification work is about, and it is worth watching: a browser that can emulate a touchscreen over AOA and a browser that can tell the user it is holding a HID device are two halves of one feature.

**And the weekly Chrome Direct Sockets scan was skipped again** — it runs on Mondays.

---

*Sources for this post: SDK Platform-Tools [release notes](https://developer.android.com/tools/releases/platform-tools) for 37.0.4 and the artifacts in `dl.google.com/android/repository/repository2-1.xml`; AOSP [Architecture of ADB Wifi](https://android.googlesource.com/platform/packages/modules/adb/+/HEAD/docs/dev/adb_wifi.md), [IAdbManager.aidl](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/core/java/android/debug/IAdbManager.aidl), and [AdbService.java](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/services/core/java/com/android/server/adb/AdbService.java); `yume-chan/ya-webadb` [libraries/adb/src/server/commands/wireless.ts](https://github.com/yume-chan/ya-webadb/blob/main/libraries/adb/src/server/commands/wireless.ts), [m-dns.ts](https://github.com/yume-chan/ya-webadb/blob/main/libraries/adb/src/server/commands/m-dns.ts) and PR [#882](https://github.com/yume-chan/ya-webadb/pull/882); Chromium commits [`8f5aaf0009`](https://chromium.googlesource.com/chromium/src/+/8f5aaf0009f6c93ff4a238a81d2a2df6de06f978), [`229a316fc5`](https://chromium.googlesource.com/chromium/src/+/229a316fc5) and [`10e9e6c195`](https://chromium.googlesource.com/chromium/src/+/10e9e6c195fc651181cc71edacc028296cd67d39), plus `chrome/browser/hid/hid_pinned_notification.cc`, `chrome/browser/usb/usb_pinned_notification.cc` and `chrome/browser/device_notifications/device_pinned_notification_renderer.cc`; Chrome Platform Status feature [6220740243357696](https://chromestatus.com/feature/6220740243357696) and the [Chrome 160 release notes](https://chromestatus.com/release-notes/160); the [Chromium release schedule](https://chromiumdash.appspot.com/schedule) and Chrome for Testing's `last-known-good-versions.json`.*
