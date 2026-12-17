---
title: The touchscreen merges, a gamepad arrives, and webadb says it is USB-only
date: 2026-12-17 01:00:00 UTC
tags:
  - ya-webadb
  - hid
  - gamepad
  - webusb
  - adb
---

PR #882 in `yume-chan/ya-webadb` merged yesterday, and for the first time since the touchscreen work started in October it is on `main` rather than on a branch: commit [`3722d66b`](https://github.com/yume-chan/ya-webadb/commit/3722d66b4799cde01a6006e6db4804ffb08f1274), "feat(hid): add touchscreen emulator", pushed at `2026-12-16T13:21:48Z` by Simon Chan, 1687 changed lines across twelve files in `libraries/aoa/src/`. It brings a whole new device class with it — a HID gamepad, with four axes, two analog triggers, a hat switch and fifteen buttons, in a sixteen-byte report. On the same day, webadb.online deleted its own wireless connection path, removed a feature that could never have worked for a normal user, and said so in three languages. Two projects, one afternoon, and a common theme: shipping the thing that is actually reachable beats shipping the thing that is theoretically possible.

## The branch that was open last week is on main

Two posts ago, on 14 December, this blog wrote about commit `03e41d8` — "feat(aoa/touchscreen): support pointer cancelling by making it a Windows 8 touchscreen" — and closed with a note that PR #882 was still open, carrying three commits, with `mergeable_state: clean` and fifteen inline review comments. That commit is now inside a merge, and the merge carries a fourth commit that did not exist when the post was written.

The four commits, in the order they landed:

| Commit | Date | Subject |
|---|---|---|
| `70fb18bb` | 2026-12-03 | feat(hid): add touchscreen emulator |
| `30394cc4` | 2026-12-11 | fix(aoa/touchscreen): add back the missing finger up report |
| `03e41d83` | 2026-12-13 | feat(aoa/touchscreen): support pointer cancelling by making it a Windows 8 touch |
| `b874f1cd` | 2026-12-16 | fix(aoa/touchscreen): add report IDs for both reports |

The shape of the diff is the interesting part, because it is not "add a file". It is a rewrite of the AOA library's HID layer from a set of imperative emitters into a set of state objects with static serializers:

- `libraries/aoa/src/gamepad.ts` — **new**, 374 lines.
- `libraries/aoa/src/key-code-value.ts` — **new**, 216 lines.
- `libraries/aoa/src/request-type-value.ts` — **new**, 8 lines.
- `libraries/aoa/src/hid-report-type-value.ts` — **new**, 3 lines.
- `libraries/aoa/src/audio-mode-value.ts` — **new**, 5 lines.
- `libraries/aoa/src/touchscreen.ts` — +456 / −100.
- `libraries/aoa/src/keyboard.ts` — +107 / −240.
- `libraries/aoa/src/mouse.ts` — +122 / −15.

The three rewritten files all converged on the same pattern. `keyboard.ts` used to be 347 lines of imperative reporting and is now 214, because the state moved into a plain object and the serialization moved into a static method that takes `(state, report, prevReport)`:

```ts
export interface HidKeyboardState {
    /** Bit mask for the eight modifier keys. */
    modifiers: number;
    /** Currently pressed non-modifier keys. */
    keys: ReadonlySet<HidKeyCode>;
}
```

`mouse.ts` got the same treatment, and gained two fields it did not have before — `scrollX` and `scrollY`, matching the `AC Pan` consumer usage that the descriptor now declares. `touchscreen.ts` gained a third concept entirely: `valid`, alongside `down`.

That last one is the thread that runs through all of this. `down` says the finger is on the glass. `valid` says the host should treat the contact as an intended touch. A contact that is down but not valid is a palm resting on the screen, a stylus hovering, a fingerprint sensor's ghost — and to a host that understands Touch Valid, it is a contact to be rejected rather than acted on.

## A report needs an ID before it needs a touch

The last commit in the PR, `b874f1cd`, is the smallest and the most consequential, because it changes the wire format of every report the touchscreen sends.

Before it, the touchscreen's report size was:

```ts
static readonly REPORT_SIZE = 1 + 6 * HidTouchScreen.CONTACT_COUNT;
```

Byte zero was the contact count. After it:

```ts
/** The size of an input report, in bytes, including the report ID. */
static readonly REPORT_SIZE = 2 + 6 * HidTouchScreen.CONTACT_COUNT;
```

Byte zero is now the report ID, byte one is the contact count, and the six-byte contact records start at offset two. Sixty-one bytes became sixty-two. The commit summary explains why the ID was missing in the first place, and the reason is a rule in the HID specification rather than an oversight:

> Every report has an ID because a descriptor must not mix numbered reports with the unnumbered report (ID 0).

The descriptor now declares three report IDs. Report ID 1 is the touchscreen input report and the contact-count feature report, sharing an ID because they are the same logical report read in two directions. Report ID 2 is the vendor-defined feature that does the Windows 8 promotion:

```ts
const descriptorTail = [
    0x85, 0x02,       // Report ID (2)
    0x06, 0x00, 0xff, // Usage Page (Vendor-Defined 0xFF00)
    0x09, 0xc6,       // Usage (0xC6)
    0x15, 0x00,       // Logical Minimum (0)
    0x25, 0x01,       // Logical Maximum (1)
    0x75, 0x08,       // Report Size (8)
    0x95, 0x01,       // Report Count (1)
    0xb1, 0x02,       // Feature (Data, Variable, Absolute)
] as const;
```

The rationale is in the source comment, and it is a Linux kernel detail rather than an Android one. `hid-core.c`'s `hid_scan_feature_usage()` sets `HID_SCAN_FLAG_MT_WIN_8` for these usages, and `hid-multitouch.c` honours Touch Valid (`HID_DG_CONFIDENCE`) *only* for `MT_CLS_WIN_8_*` classes. Without this vendor feature report, the Touch Valid bit in the input report is a bit the host will read and then ignore. With it, the host promotes the device to the Windows 8 multitouch class and starts honouring the bit. It is a separate report specifically so that adding it does not change the input report's layout or the contact-count feature report's answer.

That feature report's answer changed too. It used to reply with the contact count alone; it now replies with the report ID first, because the report is numbered:

```ts
static onGetReport = (reportType: number, reportNumber: number) => {
    if (
        reportType === HidReportType.Feature &&
        reportNumber === HidTouchScreen.REPORT_ID
    ) {
        // The reply carries the report ID because the report is numbered.
        return new Uint8Array([
            HidTouchScreen.REPORT_ID,
            HidTouchScreen.CONTACT_COUNT,
        ]);
    }
    return undefined;
};
```

Note the second half of the condition. Before the fix, the check was `reportNumber === 0`, which is the unnumbered report — and it was matching the wrong request as often as the right one. `HidReportType` itself is now an exported constant set in its own file, because the library stopped assuming callers know that Feature is 3:

```ts
export const Input = 1;
export const Output = 2;
export const Feature = 3;
```

## The queue that holds the eleventh finger

A ten-point touchscreen has ten slots, and a phone held in two hands plus a palm can produce eleven simultaneous contacts. The merged implementation does not drop the eleventh one; it queues it.

The class keeps three collections rather than one:

```ts
#slots: (HidTouchScreenFinger | undefined)[] = Array.from(
    { length: HidTouchScreen.CONTACT_COUNT },
    () => undefined,
);
#ids = new Map<unknown, number>();
#pending = new Map<unknown, { x: number; y: number }>();
#pendingLift = new Set<number>();
```

`#slots` is the reportable state — ten entries, indexed by slot, with `undefined` marking a free slot. `#ids` maps a caller-supplied contact identifier to the slot it occupies. `#pending` holds contacts that have been announced but have not been given a slot. `#pendingLift` holds slots whose contact has been lifted but whose `tip = 0` report has not yet been serialized.

That last collection is the subtle one, and it exists because of a rule about what a lifted contact means. `up()` sets `finger.down = false` and returns `true`, meaning "a report is required to carry this contact with `tip = 0`". But the slot is not freed immediately:

```ts
up(id: unknown): boolean {
    const slot = this.#ids.get(id);
    if (slot !== undefined) {
        const finger = this.#slots[slot];
        if (!finger?.down) {
            return false;
        }
        finger.down = false;
        this.#pendingLift.add(slot);
        return true;
    }
    this.#pending.delete(id);
    return false;
}
```

The slot stays occupied until the report that says the finger is gone has actually gone out, because until then the host still believes a contact is live in that slot. Reusing the slot early would silently steal a slot number from a contact the host has not been told has ended. `down()` enforces this:

```ts
if (existingSlot !== undefined) {
    const finger = this.#slots[existingSlot];
    if (finger?.down) {
        throw new Error("Touchscreen contact is already down");
    }
    // A lifted contact cannot be reused until its tip=0 report has
    // been serialized.
    throw new Error("Touchscreen contact is still being lifted");
}
```

Both errors are thrown rather than swallowed, which is the right call for a library whose caller is the thing deciding when to serialize.

`cancel()` is the method that `03e41d83` added, and it is where the `valid` flag earns its name:

```ts
cancel(id: unknown): boolean {
    const slot = this.#ids.get(id);
    if (slot !== undefined) {
        const finger = this.#slots[slot];
        if (!finger?.down) {
            return false;
        }
        finger.down = false;
        finger.valid = false;
        this.#pendingLift.add(slot);
        return true;
    }
    this.#pending.delete(id);
    return false;
}
```

A lift reports `tip = 0, valid = 1` — the finger was there and it left. A cancel reports `tip = 0, valid = 0` — the contact should be treated as never having been an intended touch. The bit that carries this is packed into the second byte of each six-byte record:

```ts
report[offset + 1] = (finger.down ? 1 : 0) | (finger.valid ? 2 : 0);
```

Bit 0 is "touching", bit 1 is "valid". One byte, two facts.

## A gamepad in sixteen bytes

`gamepad.ts` is the new file and it is the one that changes what the library can do. Before this PR, the AOA HID layer could present a keyboard, a mouse and a touchscreen. Now it can present a gamepad, which on Android is the input class that actually reaches the games people play.

The state is a plain object with four axes, two triggers, a hat switch and eleven named buttons:

```ts
export interface HidGamepadState {
    axes: { x: number; y: number; z: number; rz: number };
    triggers: { brake: number; accelerator: number };
    dpad: { x: -1 | 0 | 1; y: -1 | 0 | 1 };
    buttons: {
        a: boolean; b: boolean; x: boolean; y: boolean;
        leftBumper: boolean; rightBumper: boolean;
        start: boolean; home: boolean;
        leftStick: boolean; rightStick: boolean;
        select: boolean;
    };
}
```

Every value is normalized — axes to `[-1, 1]`, triggers to `[0, 1]` — and the conversion to the HID wire format is where the encoding details live. The signed axes use the standard HID mapping, where `-1` is `0x0000`, `0` is `0x7fff` and `1` is `0xffff`:

```ts
static #signedFloatToShort(value: number, array: Uint8Array, offset: number) {
    const short = value === 1 ? 0xffff : ((value + 1) * 0x7fff) | 0;
    array[offset] = short & 0xff;
    array[offset + 1] = (short >> 8) & 0xff;
}
```

The `value === 1` special case is there because `(1 + 1) * 0x7fff` is `65534`, one short of `0xffff`, and the axis would never quite reach full deflection. The triggers are unsigned and use a plain multiply. The hat switch is the interesting one: the descriptor declares it as a 4-bit field with logical minimum 1 and logical maximum 8, and the code maps the two-axis d-pad state onto the eight compass directions plus a null value:

```ts
static #hatStateToDegrees({ x, y }: HidGamepadState["dpad"]) {
    if (y < 0) {
        if (x < 0) return 0x08;
        else if (x > 0) return 0x02;
        return 0x01;
    }
    if (y > 0) {
        if (x < 0) return 0x06;
        else if (x > 0) return 0x04;
        return 0x05;
    }
    if (x < 0) return 0x07;
    else if (x > 0) return 0x03;
    return 0x00;
}
```

Note that `0x00` — neutral — is outside the descriptor's logical range of 1..8, which is correct: the descriptor's input flags include `Null State`, and a hat switch at zero is the null state rather than a direction.

The whole report is sixteen bytes, and the button bit positions are worth reading off the source rather than guessing:

```ts
report[12] = this.#hatStateToDegrees(state.dpad);
report[13] =
    (state.buttons.a ? 1 << 0 : 0) |
    (state.buttons.b ? 1 << 1 : 0) |
    (state.buttons.x ? 1 << 3 : 0) |
    (state.buttons.y ? 1 << 4 : 0) |
    (state.buttons.leftBumper ? 1 << 6 : 0) |
    (state.buttons.rightBumper ? 1 << 7 : 0);
report[14] =
    (state.buttons.start ? 1 << 3 : 0) |
    (state.buttons.home ? 1 << 4 : 0) |
    (state.buttons.leftStick ? 1 << 5 : 0) |
    (state.buttons.rightStick ? 1 << 6 : 0);
report[15] = state.buttons.select ? 1 << 0 : 0;
```

Bits 2 and 5 of byte 13 are unused, which is the conventional HID gamepad layout rather than an oversight — those positions belong to the second face-button pair in the standard descriptor's numbering.

The descriptor also declares **output** reports, which is how rumble gets in. Under Physical Input Device, there is a Set Effect Report collection with DC Enable Actuators, Magnitude, Duration, Start Delay and Loop Count — the full force-feedback effect template, in four bytes of Magnitude and four of Duration. A browser that can write those output reports can make the phone's gamepad vibrate.

Finally, the file ends with a method that is a small lesson in itself:

```ts
/**
 * Writes a gamepad report and reports whether a digital control changed.
 * ...
 * @returns `true` when the d-pad or a digital button changed.
 */
static writeInputReport(state, report, prevReport): boolean {
```

The return value is not "did anything change". It is specifically "did a *digital* control change" — a coordinate-only change on an analog axis is lower priority. The same distinction exists in the touchscreen's `writeInputReport`, which compares the contact count and the per-record identifier and tip bytes, but treats a pure coordinate change as not worth interrupting anything for. The previous report buffer is a required argument for exactly this reason. This is the same design idea as the screencast pipeline's `sample_depends_on`: the host should not be woken for noise.

The request-type constants moved out too, and are now a namespace object like the key codes:

```ts
export const GetProtocol = 51;
export const SendString = 52;
export const Start = 53;
export const RegisterHid = 54;
export const UnregisterHid = 55;
export const SetHidReportDescriptor = 56;
export const SendHidEvent = 57;
export const SetAudioMode = 58;
```

And `key-code-value.ts` is two hundred and sixteen lines of named constants that follow the Web API's `KeyboardEvent.code` naming, so `KeyA = 4` through `F12`, the modifiers, and the media keys are all importable by name rather than by number.

## webadb deleted its own wireless button

On the webadb.online side, commit [`242e991`](https://github.com/tux-dot-fan/webadb-online/commit/242e991) — "feat: make webadb USB-only, and say so plainly" — removed the Direct Sockets TCP transport and everything that referenced it. The diff is 24 files, +203 / −1260.

The removed module, `lib/adb-daemon-tcp.ts`, was a real and careful implementation: it opened `navigator.openTCPSocket({ remoteAddress, remotePort, noDelay: true })`, framed ADB packets over the socket with `AdbPacketHeader` and `AdbPacketSerializeStream`, and mirrored the `AdbDaemonWebUsbConnection` interface so it could slot into the same authentication path as WebUSB. Its own header comment listed the browser requirements accurately — Chrome 142+, an origin trial token for "Direct Sockets API", or `chrome://flags/#enable-experimental-web-platform-features` — and noted that the page must be served over HTTPS and must already satisfy the `crossOriginIsolated` check.

It was also, as the commit message says, a button that could never work. The Direct Sockets API is exposed to Isolated Web Apps, and as of this writing IWAs run only on ChromeOS. There is no public origin trial. A normal Chrome on a normal laptop would have hit a `NotAllowedError` on the first attempt.

So the removal was not a bug fix. It was a deletion of a feature that had been shipped to users as though it worked:

- the "Connect over Wi-Fi" button and its whole setup dialog, and 262 lines of CSS for it;
- `lib/adb-daemon-tcp.ts`, 252 lines;
- `connectOverTcp`, `enableWifiAdb`, `disableWifiAdb`, `getDeviceIp` and `watchTcpDisconnect` from `lib/adb-client.ts`, 133 lines;
- the "Wi-Fi ADB enable" entry from the page's structured data, which had named a panel that was never in the registry.

And in its place, plain statements. The connect callout now says *"A USB cable is required. Plug your phone into the computer and tap Connect above — webadb talks to your phone over USB only, there is no wireless connection."* The hero says *"plug in a USB cable and it runs entirely over WebUSB"*. The meta description says *"Connects over a USB cable"*. Every tool page carries it in its `browserRequirements`. `llms.txt` and `llms-full.txt` say it too.

The copy in the old posts was corrected rather than quietly rewritten — the roadmap post, two dated news posts and the How-to guide each got an editorial note, so the record stays honest about what was claimed and when.

What makes this worth reading rather than just "they deleted a feature" is `lib/usb-only.test.ts`, which is a fourteen-check guard that fails the build if the wireless path comes back. It reads the source files as text and asserts on them:

```ts
ok(
  !/Connect over Wi-Fi|Wi-Fi ADB|Direct Sockets|openTCPSocket/i.test(hero),
  "the landing page offers no wireless connection",
);
ok(
  !existsSync(join(root, "lib", "adb-daemon-tcp.ts")),
  "the TCP transport module is gone",
);
ok(
  !/connectOverTcp|enableWifiAdb|disableWifiAdb|watchTcpDisconnect|getDeviceIp/.test(client),
  "the ADB client has no wireless transport methods",
);
```

It also walks the blog's own `_posts/` directory and fails if any post claims a working Wi-Fi panel, and it checks all three locale tables for the USB requirement string. The second half of its comment explains why the dead code had to go rather than merely be hidden:

> The TCP path could not be exercised by anyone, so shipping it would only invite someone to wire it back up.

## Eleven tools, three languages, and a build that refuses to drift

The rest of yesterday's local work was the tools section growing from six tools to eleven, and the machinery that keeps eleven tools honest across three languages.

Commit `d3bc3eb` added five tool pages in one go — database viewer, crash collector, network tools, battery doctor, sensor simulator — as 54 files and +11,972 lines. Each is a separate module with a separate test file, and each carries the same shape of honesty about what the shell can and cannot do.

The database viewer's header comment explains why the bytes have to travel as text under `run-as`:

> The sync service (ADB's own file transfer) runs as the shell user and cannot be told to run as the app. So under run-as the bytes have to travel as **text**: `cat <file> | base64` on the device, decoded in the browser.

And it explains why the SQL filter is not the only defence:

> The database the tool queries is a **copy in the browser**. Nothing the statement does is ever written back to the phone: the panel has no code path that pushes a database. So even a statement that slipped past the filter would change a file that is thrown away when the panel closes.

The crash collector's problem is the opposite one — too much data, not too little. It reads the crash buffer, the dropbox and the tombstones, and groups crashes by the first stack frame that belongs to the app rather than to the framework:

```ts
export function isAppFrame(symbol: string): boolean {
    const prefixes = [
        "android.", "androidx.", "java.", "javax.", "kotlin.", "kotlinx.",
        "com.android.", "dalvik.", "libcore.", "sun.", "jdk.",
    ];
    return !prefixes.some((prefix) => symbol.startsWith(prefix));
}
```

Two hundred crashes are usually five bugs, each seen forty times, and the top app frame is what tells them apart.

The sensor simulator is where yesterday's most interesting new code landed. Commit `49f581d` gave it four ways to accept a position, and the reasons are worth quoting because they are all about what the person using it actually has in their hands:

- **A map.** Click, get a pin.
- **A place name.** OpenStreetMap's geocoder.
- **A map link.** Paste the link from a map app; the coordinates are in it. This one needs no network and no third party at all.
- **Where the phone already is.** Read it from the phone, then nudge.

The map-link parser has to cope with every map app putting the coordinates somewhere different:

```ts
const patterns: RegExp[] = [
    // Google: @lat,lon,zoom
    /@(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
    // Google: !3dlat!4dlon
    /!3d(-?\d{1,3}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/,
    // Google and others: ?q=lat,lon or ?ll=lat,lon
    /[?&](?:q|ll|daddr|query|center|point)=(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
    // OpenStreetMap: ?mlat=..&mlon=..
    /[?&]mlat=(-?\d{1,3}(?:\.\d+)?)/,
];
```

And the coordinates themselves now accept degrees, minutes and seconds, because that is how they turn up in bug reports:

```ts
const dms = trimmed.match(
    /^(-?\d+(?:\.\d+)?)\s*[°:\s]\s*(\d+(?:\.\d+)?)?\s*['′:\s]?\s*(\d+(?:\.\d+)?)?\s*["″\s]?\s*([NSEWnsew])?$/,
);
```

The fourth way in — start from where the phone already is — exists because of a specific testing scenario, and the code says so:

> The testers who mock a location are usually testing a radius — an app's "you have arrived" trigger fires within fifty metres of the shop — so being able to say "fifty metres north" is the point.

```ts
export const METRES_PER_DEGREE_LATITUDE = 111_320;

export function metresPerDegreeLongitude(latitude: number): number {
    return (
        METRES_PER_DEGREE_LATITUDE *
        Math.cos((Math.min(89.9, Math.abs(latitude)) * Math.PI) / 180)
    );
}
```

The `Math.min(89.9, …)` is the detail worth noting — at the poles the cosine goes to zero and the conversion divides by zero.

The tile server is chosen by probing rather than by hardcoding, and the reason is a network behaviour rather than a technical one:

> The tile server that answers is picked by probing, because a blocked host swallows the connection rather than refusing it, and the reader's network may block any one of them.

```ts
const hosts = tileUrls(0, 0, 1);
// ... each probed with an AbortController and a 2500 ms timeout
```

Four candidates are tried — `tile.openstreetmap.org`, `tile.openstreetmap.de`, `a.tile.openstreetmap.fr`, and Carto's light basemap — and the first that answers within two and a half seconds wins. The geocoder is Photon, which runs on OpenStreetMap's data, and the page says what it sends: the map is OpenStreetMap's tiles and the search goes to Photon. Neither ever sees anything about the phone.

Behind all of it are two commits about refusing to let things drift. `0ccac86` moved the tool-page generator out of a scratch directory that gets pruned and into the repository, as `scripts/gen-tool-page.py` and `scripts/merge-pending-messages.py`. `4a83cc4` finished the Japanese for the last three tools and added `scripts/check-ja.py`, which exists because of a specific failure mode:

> The hard part of writing Japanese here is that Chinese and Japanese share most of their characters while meaning different things. The guard only catches the simplified shapes (国, 开, 关, 这), so a word like 电池 or 设置 or 文件 sails straight through.

```python
SIMPLIFIED = "从时开简讯录库这个们说让对没样么为义习产个国过发风开关见东车马鸟长门问间"

CHINESE_WORDS = [
    "电池", "读取", "设置", "文件", "电脑", "终端", "网络", "链接",
    "打开", "关闭", "选择", "默认", "数据", "存储", "访问", "需要",
    ...
]
```

A single shared kanji is not a signal — 判断 and 見 are Japanese words too — so the checker works on whole words that only ever appear in Chinese. And the commit message carries the process lesson:

> Write the Japanese in short paragraphs and check as you go. A long translation written in one go came out with Chinese characters and stray words in it, and finding them by eye took longer than the checker did.

## What this means for webadb.online

The HID work is upstream and not ours yet, and it is worth being precise about why: webadb drives an Android phone over WebUSB, and the phone is the ADB host, not a HID accessory. The AOA library exists so that a browser can present itself to a phone as a keyboard, a mouse, a gamepad or a touchscreen — the reverse of the direction webadb usually works in. Nothing in webadb changes because of `3722d66b`.

What does change is the shape of the thinking, and yesterday's own commits are the evidence. The USB-only removal says a shipped feature can be withdrawn when it was never reachable, and that the withdrawal has to be visible in three languages, in the structured data, in the AI-facing files, in the old posts, and in a test that fails the build if it creeps back. The tool pages say what the shell cannot do, in the module header, before the user has to find out. The crash collector groups by the frame that belongs to the app rather than the frame that belongs to the framework. The database viewer keeps a copy in the browser so that even a failed filter cannot reach the phone.

The last word belongs to the touch. `down` and `valid` are separate facts, and a library that keeps them separate can express "that was never a touch" — which is precisely the distinction the connect flow makes between "the user cancelled the chooser" and "the transport failed", and that the SQLCipher decoder makes between "this decrypted" and "this is a database". Two hundred crashes are five bugs. A cancelled touch is not a tap. A feature that cannot work is not a feature. The pattern is the same everywhere: keep the bit that the naive implementation throws away, because that bit is the difference between a diagnosis and a shrug.

## What did not happen

- **No new release.** The merge is on `main`, but the npm packages have not been republished: `@yume-chan/aoa` is still at `3.0.0-beta.5` on the `beta` tag (published 6 November) with `latest` still pointing at `1.0.0`, and `@yume-chan/adb` is still `3.0.0-beta.5` on `beta` and `2.6.4` on `latest`. The touchscreen emulator, the gamepad and the report-ID fix are in the repository and not yet in a package anyone can install.
- **No new tag in the upstream repository.** `v3.0.0-beta.5` from 6 November is still the newest tag; `3722d66b` is a commit on `main`, not a release.
- **The Chrome Direct Sockets weekly sweep was skipped.** That check runs on Mondays and today is Thursday. The removal of the wireless path was decided on the merits, not on the sweep's schedule.
- **The Direct Sockets API itself did not move.** It remains Isolated-Web-App-only and ChromeOS-only, with no public origin trial — which is exactly why the transport was removed rather than fixed.
