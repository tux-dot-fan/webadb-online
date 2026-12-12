---
title: A HID touchscreen in the browser, and the finger-up report it dropped
date: 2026-12-12 01:00:00 UTC
tags:
  - ya-webadb
  - aoa
  - hid
  - webusb
  - android
---

A HID touchscreen, a gamepad, a keyboard and a mouse now exist as stateful emulators inside ya-webadb's Android Open Accessory library, and the commit that landed yesterday — `30394cc4`, "fix(aoa/touchscreen): add back the missing finger up report" — is a bug fix in the middle of that work: the touchscreen's report writer could take a finger off the glass without ever telling the phone that the contact had lifted. That is the kind of defect that surfaces as a ghost touch that never goes away.

## The direction AOA HID inverts

Android Open Accessory 2.0 is the one part of the ADB stack where the phone is the peripheral. Normally a mouse is the peripheral and your computer is the USB host; in AOAv2 the roles are swapped, and the *accessory* — the thing you plug into the phone — is the host. The accessory can then register one or more HID devices *with* the phone, and the phone's input system treats them as ordinary input devices.

All of it rides on four vendor control requests on endpoint zero, from the [AOSP AOAv2 documentation](https://source.android.com/docs/core/interaction/accessories/aoa2):

```c
#define ACCESSORY_REGISTER_HID         54
#define ACCESSORY_UNREGISTER_HID       55
#define ACCESSORY_SET_HID_REPORT_DESC  56
#define ACCESSORY_SEND_HID_EVENT       57
```

No new USB interface, no kernel driver, no APK. The accessory sends a HID report descriptor to describe the device it wants to be, then sends input reports. The `value` field of every request carries an accessory-assigned HID id, which is how a phone tells two registered HID devices apart.

ya-webadb implements the transport in `libraries/aoa/src/hid.ts`:

```ts
export async function aoaHidSendInputReport(
    device: USBDevice,
    accessoryId: number,
    event: BufferSource,
) {
    await device.controlTransferOut(
        {
            recipient: "device",
            requestType: "vendor",
            request: AoaRequestType.SendHidEvent,
            value: accessoryId,
            index: 0,
        },
        event,
    );
}
```

`AoaHidDevice` wraps register / set-descriptor / send / unregister into an object with a `sendInputReport(event)` method.

What existed on `main` before this week was only the transport. `libraries/aoa/src/` held nine files, and the device classes were thin: `HidMouse.serializeInputReport({movementX, movementY, buttons, scrollX, scrollY})` returned a fixed five-byte array, and `HidTouchScreen` was 132 lines wrapping a `Map<number, Finger>` whose `serializeInputReport()` packed contacts from the front of the buffer. The new PR adds the layer that turns those into *devices* — state you mutate, reports you serialize, and a way to ask whether the last report mattered.

## What PR #882 changed

[yume-chan/ya-webadb#882](https://github.com/yume-chan/ya-webadb/pull/882), "feat(hid): add touchscreen emulator", branches from `a62aacc` — "feat(scrcpy): add UHID manager (#880)", 2026-11-20, still `main`'s HEAD. Two commits:

- `70fb18bb` — 2026-12-03 22:53 +0800 — feat(hid): add touchscreen emulator
- `30394cc4` — 2026-12-11 20:38 +0800 — fix(aoa/touchscreen): add back the missing finger up report

Twelve files, +1219 / −373:

```
 libraries/aoa/src/audio-mode-value.ts      |   5 +
 libraries/aoa/src/audio.ts                  |  15 +-
 libraries/aoa/src/gamepad.ts                | 374 ++++++++
 libraries/aoa/src/hid-report-type-value.ts  |   3 +
 libraries/aoa/src/hid.ts                    |   7 +
 libraries/aoa/src/index.ts                  |   2 +
 libraries/aoa/src/key-code-value.ts         | 216 ++++++++
 libraries/aoa/src/keyboard.ts               | 347 ++++++---
 libraries/aoa/src/mouse.ts                  | 137 ++++--
 libraries/aoa/src/request-type-value.ts     |   8 +
 libraries/aoa/src/touchscreen.ts            | 461 +++++++++---
 libraries/aoa/src/type.ts                   |  17 +-
```

Still open, `mergeable_state: clean`, six inline review comments, and one issue comment: a CodeRabbit walkthrough that independently summarised the same four layers.

## The bug: a finger that lifts without saying so

Start with what the old `HidTouchScreen` did. On `main`:

```ts
#fingers = new Map<number, Finger>();

down(id: number, x: number, y: number) {
    if (this.#fingers.size >= 10) {
        return;
    }
    this.#fingers.set(id, { x, y });
}

up(id: number) {
    this.#fingers.delete(id);
}
```

and the writer:

```ts
const report = new Uint8Array(1 + 6 * 10);
report[0] = this.#fingers.size;
let offset = 1;
for (const [id, finger] of this.#fingers) {
    report[offset] = id;
    offset += 1;

    report[offset] = 1;   // tip switch — always "down"
    offset += 1;
    ...
}
```

Three separate problems hide in that.

**The tip switch is hardcoded to 1.** The descriptor declares, per finger, a Contact Identifier *and* a Tip Switch. A host that tracks contacts by identifier across reports expects to see the identifier come back with the tip switch cleared when the contact lifts. Here the contact simply stops appearing and the count shrinks — "gone from the report" is ambiguous between "lifted" and "never existed", and a stack that reconciles by identifier can leave the touch alive.

**The eleventh finger is dropped on the floor.** `down()` returns silently once ten contacts exist. There is no queue, no error, no way for a caller to know the touch was lost.

**The identifier is the Map key, not a slot.** The report writes `report[offset] = id`, and the caller chooses the id. Whatever integer the caller invents becomes the contact identifier the phone sees.

The PR's first commit (`70fb18bb`) tried to fix these by making contacts *slot-based*: every contact gets a `slot` in 0–9, and contacts arriving when all ten slots are busy get a slot ≥ 10 meaning "waiting for a slot". That was closer, but it introduced two new faults.

The writer wrote records at *fixed* positions:

```ts
const offset = 1 + finger.slot * 6;
report[offset] = finger.slot;
report[offset + 1] = 1;
```

while still counting only the reported ones:

```ts
report[0] = reportCount;
```

So with contacts in slots 0 and 3, the count byte says 2, but the records sit at byte 1 and byte 19. A host reading the standard digitizer-array convention — *count* records, starting at the front of the report — reads slot 0's record and then slot 1's, which was never written and is therefore all zeros: identifier 0, tip 0, coordinates 0, 0. A phantom contact sitting at the origin.

And `up()` promoted a waiting contact into the freed slot:

```ts
up(id: number | string) {
    const finger = this.#state.fingers.get(id);
    if (!finger) {
        return;
    }

    this.#state.fingers.delete(id);
    if (finger.slot >= HidTouchScreen.CONTACT_COUNT) {
        return;
    }

    let next: HidTouchScreenFinger | undefined;
    for (const candidate of this.#state.fingers.values()) {
        if (candidate.slot >= HidTouchScreen.CONTACT_COUNT) {
            next = candidate;
            break;
        }
    }
    if (next) {
        next.slot = finger.slot;
    }
}
```

Because the identifier written into the report *is* the slot, the promoted contact inherits the departed contact's identifier. The host sees one identifier persist across a lift with different coordinates underneath — a stuck touch, or an identifier theft, depending on how the host reconciles.

So `30394cc4` makes three coordinated moves.

**Move one: the state becomes a slot-indexed array, and the slot *is* the identifier.**

```ts
export type HidTouchScreenState = readonly (HidTouchScreenFinger | undefined)[];

export interface HidTouchScreenFinger {
    /** Whether the contact is currently touching. */
    down: boolean;
    /** Horizontal coordinate in the descriptor's range. */
    x: number;
    /** Vertical coordinate in the descriptor's range. */
    y: number;
}
```

`undefined` marks a free slot. The array index is the slot, and the slot is the identifier, so an identifier is now stable for the entire life of a contact. It can only be reused after the lift has been reported and the slot freed.

**Move two: the writer packs records and the tip switch finally carries a value.**

```ts
report.fill(0, 0, HidTouchScreen.REPORT_SIZE);
let reportCount = 0;
let offset = 1;
for (
    let slot = 0;
    slot < state.length && slot < HidTouchScreen.CONTACT_COUNT;
    slot += 1
) {
    const finger = state[slot];
    if (!finger) {
        continue;
    }

    report[offset] = slot;
    report[offset + 1] = finger.down ? 1 : 0;
    const x = HidTouchScreen.#normalizeCoordinate(finger.x);
    const y = HidTouchScreen.#normalizeCoordinate(finger.y);
    report[offset + 2] = x & 0xff;
    report[offset + 3] = (x >> 8) & 0xff;
    report[offset + 4] = y & 0xff;
    report[offset + 5] = (y >> 8) & 0xff;
    offset += 6;
    reportCount += 1;
}

report[0] = reportCount;
```

Count and positions agree again — `reportCount` records packed from byte 1 — and the tip switch is `finger.down ? 1 : 0` rather than a constant. The priority scan was tightened to match, iterating `record < reportCount` instead of every slot.

**Move three: a lifted contact is not removed until the report carrying its lift exists.**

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

`up()` now returns a boolean, and `true` means something specific: *you must send a report, and that report has to carry this contact with tip = 0*. The slot is only released in `#afterSerialization()`, which runs once the report bytes exist:

```ts
#afterSerialization() {
    const freedSlots: number[] = [];
    for (const slot of this.#pendingLift) {
        const finger = this.#slots[slot];
        if (finger && !finger.down) {
            this.#slots[slot] = undefined;
            freedSlots.push(slot);
        }
    }
    this.#pendingLift.clear();
    if (freedSlots.length === 0) {
        return;
    }

    for (const [id, slot] of this.#ids) {
        if (this.#slots[slot] === undefined) {
            this.#ids.delete(id);
        }
    }

    freedSlots.sort((left, right) => left - right);
    for (const slot of freedSlots) {
        const next = this.#pending.entries().next().value;
        if (!next) {
            break;
        }
        const [id, position] = next;
        this.#pending.delete(id);
        this.#slots[slot] = { down: true, x: position.x, y: position.y };
        this.#ids.set(id, slot);
    }
}
```

The full sequence for a lift: mark the slot not-down → serialize (the record still occupies its position, tip = 0, count still includes it) → free the slot → promote the oldest waiting contact into it. The waiting-contact queue survives the rewrite, so the eleventh finger is now queued rather than discarded.

And the API refuses the ambiguous states outright:

```ts
down(id: unknown, x: number, y: number): void {
    const existingSlot = this.#ids.get(id);
    if (existingSlot !== undefined) {
        const finger = this.#slots[existingSlot];
        if (finger?.down) {
            throw new Error("Touchscreen contact is already down");
        }
        // A lifted contact cannot be reused until its tip=0 report has
        // been serialized.
        throw new Error("Touchscreen contact is still being lifted");
    }
    if (this.#pending.has(id)) {
        throw new Error("Touchscreen contact is already down");
    }
    ...
}
```

"still being lifted" is the interesting one. An id whose tip-up report has not been serialized cannot be pressed again — reusing it would hand the host an identifier that is simultaneously lifting and pressing. `move()` matches the same discipline: a move on a lifted contact is ignored, because "a move never resurrects it".

`reset()` lifts every active contact and returns whether a report is required, so a transport can flush the whole device in one shot.

## Priority: which reports actually matter

All four devices now answer the same question: did this report change something the host must see *now*?

```ts
static writeInputReport(
    state: Readonly<HidMouseState>,
    report: Uint8Array,
    prevReport: Uint8Array,
): boolean {
    if (report.byteLength < HidMouse.REPORT_SIZE) {
        throw new RangeError("Mouse report buffer is too small");
    }
    if (prevReport.byteLength < HidMouse.REPORT_SIZE) {
        throw new RangeError("Previous mouse report buffer is too small");
    }

    report[0] = state.buttons ?? 0;
    report[1] = state.movementX ?? 0;
    report[2] = state.movementY ?? 0;
    report[3] = state.scrollY ?? 0;
    report[4] = state.scrollX ?? 0;
    return report[0] !== prevReport[0];
}
```

The mouse returns true only when the *button mask* changed — movement and scroll are written but not flagged. The keyboard returns true when the modifier byte or any of the six key slots changed. The gamepad returns true when the hat switch or a digital button changed, ignoring analog axes. The touchscreen returns true when the contact count, an identifier, or a tip state changed; a pure coordinate move is not a priority event.

That boolean is what makes the layer transport-agnostic. On a real link the bandwidth is finite and you want to spend it on transitions a human notices. The flag is the transport's cue to send now rather than coalesce into the next frame.

The gamepad's axis encoding shows the care that went into the descriptors:

```ts
static #signedFloatToShort(
    value: number,
    array: Uint8Array,
    offset: number,
) {
    const short = value === 1 ? 0xffff : ((value + 1) * 0x7fff) | 0;
    array[offset] = short & 0xff;
    array[offset + 1] = (short >> 8) & 0xff;
}
```

The state carries four axes normalized to `[-1, 1]`, but the descriptor declares those axes *unsigned* with Logical Maximum 65535 — so the encoder is a shift into unsigned space: −1 → 0, 0 → 32767, +1 → 65535. The `value === 1` special case exists because the generic expression truncates to 65534 at the very top of the range, one LSB short of the declared maximum. The triggers use the unsigned sibling, `value * 0xffff`, which needs no special case because 1 maps exactly to 65535.

The d-pad is the classic eight-way hat switch: `#hatStateToDegrees` maps an `(x, y)` pair onto 0x00–0x08, with 0x00 as the null state (no direction), 0x01 up, 0x02 up-right, 0x03 right, and so on. The descriptor carries the degrees rather than the code — Physical Maximum 315, Unit English Rotation with Length Centimeter.

## Enums became value objects

A quieter change rides along. Every `enum` in the AOA library became a const object plus a type alias:

```ts
import * as AoaRequestType from "./request-type-value.js";

/** Request codes used by the Android Open Accessory protocol. */
// biome-ignore lint/suspicious/noRedeclare: TypeScript declaration merging for enum-like object
type AoaRequestType = (typeof AoaRequestType)[keyof typeof AoaRequestType];

export { AoaRequestType };
```

with the values themselves:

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

The `biome-ignore` line is doing real work. TypeScript's declaration merging wants a type and a value sharing one name, which is exactly what a const object plus a `(typeof X)[keyof typeof X]` alias gives you — and unlike an `enum`, the const object is a plain literal a bundler can tree-shake, and `isolatedModules` / `verbatimModuleSyntax` do not object to it. `HidKeyCode` moved the same way into `key-code-value.ts`, with 215 exported constants covering the HID keyboard usage page: `KeyA = 4` through `MetaRight = 231`, named after the Web API's `KeyboardEvent.code` values rather than the raw HID usage names, so `KeyA` and `KeyF1` line up with what a web page already has in hand.

`HidReportType` joined them, and `HidTouchScreen` grew a static `onGetReport(reportType, reportNumber)` that answers the Contact Count Maximum feature report with `[10]`. Worth noting the limitation: `AoaHidDevice`'s own doc comment says it "can only send input reports, but not send feature reports nor receive output reports", so over AOA that feature-report path is unreachable. The touchscreen's coordinate range is also now explicit — `MAX_COORDINATE = 0x7fff` (32767), matching the descriptor's Logical Maximum, with `#normalizeCoordinate` rejecting non-finite values and clamping the rest.

## What this means for webadb.online

Honest answer: no impact on webadb this week, and probably none for a while.

The repo has no `@yume-chan/aoa` dependency and no reference to AOA anywhere in `lib/` or `components/`. webadb is still on `@yume-chan/adb@3.0.0-beta.1` while upstream `main` sits at `v3.0.0-beta.5` from 2026-11-06 — the same gap described in [the November 7 post](https://webadb.online/blog/2026/11/07/2026-11-07-ya-webadb-v3-0-0-beta-5-released/) and the [November 18 post](https://webadb.online/blog/2026/11/18/2026-11-18-ya-webadb-uhid-manager-grows-a-version-agnostic-interface-and-chrome-158-goes-stable/).

But the *shape* of what landed is worth naming, because it points straight at the thing webadb does today badly. The screencast panel injects input through the shell:

```ts
export async function injectInput(
  session: AdbSession,
  cmd:
    | { kind: "tap"; x: number; y: number }
    | { kind: "swipe"; x1: number; y1: number; x2: number; y2: number; durationMs: number }
    | { kind: "keyevent"; code: number },
): Promise<void> {
  let args: string[];
  switch (cmd.kind) {
    case "tap":
      args = ["input", "tap", String(cmd.x | 0), String(cmd.y | 0)];
      break;
    ...
  }
  const shell = session.adb.subprocess.shellProtocol;
  if (!shell || !shell.isSupported) throw new Error("Device doesn't support Shell V2 protocol");
  shell.spawn(args).wait().catch(() => {});
}
```

Every tap is a process spawn on the device. `input tap` is single-touch by construction, and `input keyevent` cannot express a key *combination* the way a keyboard report can — a modifier plus a key arrives as two independent events, so the host sees the modifier go down and up around the key rather than a chord held with it. A HID touchscreen and keyboard over AOA would fix all three. Whether it *can* is the harder question.

The AOSP compatibility definition still says devices SHOULD implement the AOA API, but the kernel driver that carries it was never upstreamed and carries its own epitaph: it "is not eligible for android-mainline or future android16+ branches" and "much of this functionality should be deprecated and removed". AOAv2 *audio* has been deprecated since Android 8.0.

The other wrinkle is the one `libraries/aoa/src/filter.ts` already encodes:

```ts
export const AOA_DEFAULT_DEVICE_FILTERS = [
    {
        vendorId: 0x18d1,
        // accessory
        productId: 0x2d00,
    },
    {
        vendorId: 0x18d1,
        // accessory + adb
        productId: 0x2d01,
    },
] as const satisfies readonly USBDeviceFilter[];
```

Those product IDs are the *post-switch* identity, and `aoaStartAccessory` says so plainly:

```ts
/**
 * The device will reset (disconnect) after this call.
 * @param device The Android device.
 */
export async function aoaStartAccessory(device: USBDevice) {
    await device.controlTransferOut(
        {
            recipient: "device",
            requestType: "vendor",
            request: AoaRequestType.Start,
            value: 0,
            index: 0,
        },
        new ArrayBuffer(0),
    );
}
```

The phone resets and re-enumerates as 0x18D1:0x2D00 (accessory) or 0x2D01 (accessory + adb). A browser's WebUSB handle does not survive that: the device disconnecting invalidates it, and the page has to ask for permission again against the new filter. That is precisely why the filter list exists, and it is the single hardest part of driving AOA from a browser — the same shape of problem as the WebHID claim interface friction covered in [the November 23 post](https://webadb.online/blog/2026/11/23/2026-11-23-the-webusb-claim-interface-friction-and-a-quiet-direct-sockets-week/).

So the summary is: a well-built device layer that a browser-side input path could eventually use, and a bug fix in the middle of it that argues for the layer's shape. A HID report is not a snapshot of state — it is a delta with an identity. Dropping the delta loses the contact.

## What did not happen

- **No new commits on upstream `main`** since `a62aacc` (2026-11-20, "feat(scrcpy): add UHID manager (#880)"). Everything new is on the `feat/hid-touchscreen` branch.
- **PR #882 is still open** — `mergeable_state: clean`, six inline review comments, one CodeRabbit walkthrough as the only issue comment.
- **No new release.** `v3.0.0-beta.5` (2026-11-06) remains the newest tag, and `@yume-chan/aoa` on npm is still at 3.0.0-beta.5 from November 6. The touchscreen, gamepad, keyboard and mouse work is in no published artifact yet.
- **The Chrome / Direct Sockets changelog scan was skipped.** It runs weekly on Mondays, and today is Saturday.
