---
title: Cancelling a touch, cancelling a chooser, and a key that almost fits
date: 2026-12-14 01:00:00 UTC
tags:
  - ya-webadb
  - hid
  - sqlcipher
  - webusb
  - adb
---

Four commits landed on webadb.online yesterday, and an upstream ya-webadb commit landed with them, and all five are about the same thing: telling two states apart that look identical when you only look at the surface. A contact that was lifted is not a contact that was cancelled. A user who dismissed the USB chooser did not fail to connect. A database that decrypted is not necessarily a database. An APK that was uninstalled for the current user is still sitting on the read-only system partition. Each of these needs a bit of state that the naive implementation throws away, and each of them is a bug the moment the bit is missing.

## The commit that says "this was never a touch"

The upstream commit is [`03e41d8`](https://github.com/yume-chan/ya-webadb/commit/03e41d838edfec8ed9793b0e9c3e6fce3702d4cd), "feat(aoa/touchscreen): support pointer cancelling by making it a Windows 8 touchscreen", pushed on 13 December at 14:38 +0800 by Simon Chan. It is the third commit on the `feat/hid-touchscreen` branch that PR [#882](https://github.com/yume-chan/ya-webadb/pull/882) carries, and it is the one that finally explains what that branch is for.

The touchscreen report has one byte per contact that used to be nearly empty. The HID descriptor declared, per finger, a Contact Identifier (8 bits), a Tip Switch (1 bit) and then seven constant padding bits:

```
0x09, 0x51,       //   Usage (Contact Identifier)
0x15, 0x00,       //   Logical Minimum (0)
0x25, 0x09,       //   Logical Maximum (9)
0x75, 0x08,       //   Report Size (8)
0x95, 0x01,       //   Report Count (1)
0x81, 0x02,       //   Input (Data, Variable, Absolute)

0x09, 0x42,       //   Usage (Tip Switch)
0x15, 0x00,       //   Logical Minimum (0)
0x25, 0x01,       //   Logical Maximum (1)
0x75, 0x01,       //   Report Size (1)
0x95, 0x01,       //   Report Count (1)
0x81, 0x02,       //   Input (Data, Variable, Absolute)

0x95, 0x07,       //   Report Count (7)
0x81, 0x03,       //   Input (Constant)
```

Seven bits of nothing. The commit spends one of them. Touch Valid — usage `0x47` in the Digitizers page — is now a real, variable field, and the padding drops to six:

```
0x09, 0x47,       //   Usage (Touch Valid)
0x15, 0x00,       //   Logical Minimum (0)
0x25, 0x01,       //   Logical Maximum (1)
0x75, 0x01,       //   Report Size (1)
0x95, 0x01,       //   Report Count (1)
0x81, 0x02,       //   Input (Data, Variable, Absolute)

0x95, 0x06,       //   Report Count (6)
0x81, 0x03,       //   Input (Constant)
```

The report size does not change. `REPORT_SIZE` is still `1 + 6 * 10` — 61 bytes — because the tip byte was already one byte wide and the new field simply takes the second bit of it:

```ts
report[offset + 1] = (finger.down ? 1 : 0) | (finger.valid ? 2 : 0);
```

Bit 0 is "the finger is touching the glass". Bit 1 is "this contact was a real touch". That is the whole point of the commit, and it is why `HidTouchScreenFinger` gained a field:

```ts
export interface HidTouchScreenFinger {
    /** Whether the contact is currently touching. */
    down: boolean;
    /** Whether the host should treat the contact as an intended touch. */
    valid: boolean;
    /** Horizontal coordinate in the descriptor's range. */
    x: number;
    /** Vertical coordinate in the descriptor's range. */
    y: number;
}
```

And it is why there is now a third way to end a contact, next to `up()`:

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

`up()` clears the tip and leaves `valid` alone, because a lifted contact was a genuine touch that ended. `cancel()` clears the tip *and* marks the contact invalid, which is the report that says "this was never a real touch — reject it". The two produce different bytes, and the host is expected to behave differently. `reset()` — the lift-everything path — marks its contacts invalid too.

### Why the Linux kernel cares about a Microsoft quirk

Here is the part that makes the commit title make sense. The Touch Valid usage is `0x000d0047` in the kernel's vocabulary, and `include/linux/hid.h` names it:

```c
#define HID_DG_TOUCHSCREEN   0x000d0004
#define HID_DG_CONFIDENCE    0x000d0047
#define HID_DG_CONTACTID     0x000d0051
#define HID_DG_CONTACTCOUNT  0x000d0054
```

`HID_DG_CONFIDENCE` is the same usage the HID spec calls Touch Valid; the kernel is simply older than the name. And `drivers/hid/hid-multitouch.c` only bothers to read that field for a narrow set of multitouch classes:

```c
case HID_DG_CONFIDENCE:
    if ((cls->name == MT_CLS_WIN_8 ||
        cls->name == MT_CLS_WIN_8_FORCE_MULTI_INPUT ||
        cls->name == MT_CLS_WIN_8_FORCE_MULTI_INPUT_NSMU ||
        cls->name == MT_CLS_WIN_8_DISABLE_WAKEUP) &&
        (field->application == HID_DG_TOUCHPAD ||
        field->application == HID_DG_TOUCHSCREEN))
    app->quirks |= MT_QUIRK_CONFIDENCE;
```

So a touchscreen that wants to say "this contact was bogus" has to convince the kernel it is a *Windows 8* multitouch device. That is not a joke in the descriptor — it is a promotion hack, and it works through `drivers/hid/hid-core.c`:

```c
static void hid_scan_feature_usage(struct hid_parser *parser, u32 usage)
{
    if (usage == 0xff0000c5 && parser->global.report_count == 256 &&
        parser->global.report_size == 8)
        parser->scan_flags |= HID_SCAN_FLAG_MT_WIN_8;

    if (usage == 0xff0000c6 && parser->global.report_count == 1 &&
        parser->global.report_size == 8)
        parser->scan_flags |= HID_SCAN_FLAG_MT_WIN_8;
}
```

The `0xff0000c6` usage is a vendor-defined usage in page `0xFF00` — the Microsoft HID page — and it only counts as the Win 8 promotion if the feature report is exactly one byte wide with a count of one. Later in the same file:

```c
if ((parser->scan_flags & HID_SCAN_FLAG_MT_WIN_8) &&
    (hid->group == HID_GROUP_MULTITOUCH))
    hid->group = HID_GROUP_MULTITOUCH_WIN_8;
```

and the second condition needs the device to already be a multitouch device, which is set in `hid_scan_input_usage()` when the parser sees a Contact Identifier — usage `0x51` — which this descriptor has, ten times over.

So the commit adds a whole new feature report to the descriptor, and the report is deliberately shaped to match the kernel's check exactly:

```ts
const descriptorTail = [
    0x85, 0x01,       // Report ID (1)
    0x06, 0x00, 0xff, // Usage Page (Vendor-Defined 0xFF00)
    0x09, 0xc6,       // Usage (0xC6)
    0x15, 0x00,       // Logical Minimum (0)
    0x25, 0x01,       // Logical Maximum (1)
    0x75, 0x08,       // Report Size (8)
    0x95, 0x01,       // Report Count (1)
    0xb1, 0x02,       // Feature (Data, Variable, Absolute)
] as const;
```

Report Size 8, Report Count 1, usage `0xC6` on page `0xFF00`. One byte, one count, the exact triple `hid_scan_feature_usage()` looks for. It is a separate report ID, so it does not disturb the contact-count feature report or the input report — the comment in the source says as much.

Once the device is `HID_GROUP_MULTITOUCH_WIN_8`, the kernel takes the `MT_QUIRK_VALID_IS_CONFIDENCE` path and the confidence bit becomes the slot's validity:

```c
case HID_DG_CONFIDENCE:
    if (quirks & MT_QUIRK_CONFIDENCE)
        td->curdata.confidence_state = value;
    if (quirks & MT_QUIRK_VALID_IS_CONFIDENCE)
        td->curvalid = value;
    break;
```

A contact reported with `curvalid == 0` is a contact the input core drops rather than counts. That is palm rejection, and it is why the commit is worth a paragraph: an accessory that emulates a touchscreen needs a way to say "I did not mean that", and the only way to say it to a Linux host is to claim to be a Windows 8 tablet.

The review thread on the PR grew from six inline comments to fifteen over the weekend, and the four new ones from the maintainer are worth reading, because they are about state:

> It's part of our API contract that the caller needs to use double buffering, writing to front buffer (`report`) while providing back buffer (`prevReport`), to avoid extra allocations and copying.

> The imperative API changes its internal state; it doesn't care whether `write` fails (which changes the remote state). If a `write` fails, the caller should retry `write`, not `up`

> We only care about our internal state, not the remote state.

That is a deliberate design decision stated plainly: the emulator's state machine advances regardless of whether the USB write landed, and the caller is responsible for retrying the write. The local state and the remote state are two different states, and the API does not pretend otherwise.

## Cancelling the chooser is not failing to connect

The second of yesterday's webadb commits is [`fe76209`](https://github.com/tux-dot-fan/webadb-online/commit/fe762099f2471c22441145c112368f8af088d063), "tools: fix the unreadable connect button, and make connect explain itself", and it is the same theme in a completely different transport.

Two reports came in, and both were correct.

The first was that the Connect button could not be read. The tools stylesheet had a reset:

```css
.tk-root button {
  color: inherit;
}
```

`.tk-root button` is an element selector plus a class, so it has specificity (0,1,1). `.tk-btn-primary` is a single class, specificity (0,1,0). The reset therefore outranked the button's own colour rule, and the Connect button painted inherited body text on top of its blue fill: near-black on blue in the light theme, near-white on light blue in the dark one. The fix is the specificity escape hatch:

```css
:where(.tk-root) button {
```

`:where()` contributes nothing to specificity, so the reset still applies to every bare `<button>` while every `.tk-btn*` rule wins as intended. The filled-button text colour also became a variable rather than a hard-coded white — `--tk-on-accent: #ffffff` in the light theme and `#0a1220` in the dark one — because the dark theme's accent is a light blue, and white on it was wrong even once white won. Measured contrast after the change: 5.2:1 light, 6.9:1 dark.

The second report was "it just sits there". `connect()` used to do this:

```ts
let device = await this.manager.requestDevice({ filters: ADB_DEFAULT_FILTERS });
if (!device) {
    device = await this.manager.requestDevice();
    ...
}
```

If the chooser came back empty — because the user dismissed it — the code re-prompted *without* filters. The second dialog looks identical to the first, the button still reads "waiting for device", and a user who dismissed the first one sees nothing at all change. That is exactly the "it just sits there" symptom. Now there is exactly one chooser per press, and an empty result is a distinct outcome with its own type:

```ts
export class NoDeviceSelectedError extends Error {
  constructor() {
    super("No device was selected.");
    this.name = "NoDeviceSelectedError";
  }
}
```

Cancelling is a normal outcome, not an error, so the UI opens a checklist instead of an error box: USB debugging on, the Xiaomi/HyperOS "USB debugging (Security settings)" switch, the USB mode set to File transfer / MTP rather than Charging only, the "Allow USB debugging?" prompt on the unlocked phone, a data cable in a port on the machine rather than a hub, and the other tab that is holding the USB interface.

The rest of the commit is the panel finally describing what the browser is doing: a spinner and "Chrome is showing a list of USB devices" while the chooser is up, the device label while connecting, and after nine seconds a note that the dialog may be behind the window. A phone this origin already has permission for is reconnected silently on load, via a new `tryReconnect()` that asks the manager for the devices it already knows about instead of opening a chooser at all.

## A key that almost fits

The third commit is [`fd3a582`](https://github.com/tux-dot-fan/webadb-online/commit/fd3a582b4430de032b0d5353519f4cb3582d7e60), "tools: add a browser-side SQLCipher decoder, verified against real SQLCipher". It adds `lib/tools/aes.ts` and `lib/tools/sqlcipher.ts` — 626 lines between them, plus a test file and five binary fixtures.

The problem is a real one. WeChat stores its chat history in a SQLCipher-encrypted SQLite database, and the file is opaque without the key.

The [export tool](/tools/export-messages/) does exactly this, in the browser: it pulls the WeChat databases off the phone, derives the key from the phone itself, and writes CSV, JSON or text — without the file ever leaving your machine.
 There is no SQLCipher in the browser, and the WASM builds that exist are awkward to ship in a static export — one needs OpenSSL compiled in, another is a native Node binding. WebCrypto already provides PBKDF2 and AES-CBC, which is most of what the page format needs.

Almost. The page cipher is raw AES-CBC with no padding: the page size is a multiple of the block size by construction, and the last block's final byte is arbitrary page content, not a length. WebCrypto's `decrypt` always strips PKCS#7 padding and throws `OperationError` when the trailing bytes are not valid padding — which for raw ciphertext is the normal case. So WebCrypto is usable for the key derivation and not for the page cipher, and `aes.ts` is a small hand-written AES-256 decryptor whose only job is to be correct:

```ts
export function aes256CbcDecryptNoPadding(
```

The page layout itself is the interesting part, because it is nothing like what the name suggests. The first 16 bytes of the file are the KDF salt — they replace the SQLite header entirely. The key is `PBKDF2-HMAC-SHA1(password, salt, kdf_iter)` truncated to 32 bytes. Every page is `[ciphertext][reserve]`, and the reserve holds the per-page IV — which is *stored in the page*, not derived from the page number, which is why every page needs its own AES-CBC call. Page 1 is special: its first 16 bytes are the salt, so the cipher runs over `page_size - 16` bytes starting at file offset 16, and the plaintext SQLite header goes back in front of the result.

Four profiles are tried in order, because the version that wrote a given database is not knowable from the file itself:

| id | KDF | iterations | page size | reserve | HMAC |
|---|---|---|---|---|---|
| `wechat-v2` | SHA-1 | 4 000 | 1 024 | 48 | yes |
| `wechat-v3` | SHA-1 | 64 000 | 1 024 | 48 | yes |
| `wechat-nohmac` | SHA-512 | 4 000 | 1 024 | 16 | no |
| `wechat-v4` | SHA-512 | 256 000 | 4 096 | 80 | yes |

Here is the theme of the commit in one function. A wrong key does not throw; it produces a megabyte of plausible-looking nonsense. So the decoder validates the *structure* of what it decrypted rather than trusting the absence of an exception:

```ts
function looksLikeSqlite(bytes: Uint8Array, profile: SqlCipherProfile): boolean {
  if (bytes.length < 24) return false;
  const raw = (bytes[16] << 8) | bytes[17];
  const pageSize = raw === 1 ? 65536 : raw;
  if (pageSize !== profile.pageSize) return false;
  ...
  if (bytes[21] !== 64 || bytes[22] !== 32 || bytes[23] !== 32) return false;
  ...
  const pageType = bytes[100];
  return pageType === 2 || pageType === 5 || pageType === 10 || pageType === 13;
}
```

The check deliberately avoids the bytes the module itself restored — the 16-byte SQLite header is put back by the decryptor, so it would always "match". What it uses instead is the page size, the payload fractions (64, 32, 32 — constants in every SQLite file), the file change counter, the page count, and the b-tree page type at byte 100. A random decryption cannot survive all five.

The fixtures are not synthetic. Every one was produced by SQLCipher 4.13.0 itself, and the plaintext fixture was read back by SQLite afterwards. One of them contains a 3 000-byte row that spills onto an overflow page, and the test compares the decrypted bytes to the plaintext byte for byte. The wrong-password test asserts that no profile produces a plausible plaintext, and that the failure surfaces as a `DecryptionError` rather than as an empty database.

One small discrepancy, for the record: the inline comment above the `wechat-nohmac` profile says it uses "the same key derivation as SQLCipher 2", but the profile itself is `kdf: "sha512"` with 4 000 iterations, while `wechat-v2` is the SHA-1 one. The fixture pins the truth — decryption with SHA-512 and 4 000 iterations is what actually succeeds against `sqlcipher-nohmac.enc.db` — so the code is right and the comment is stale. Separately, the header of `aes.ts` says the implementation "is verified against Node's `crypto` on random keys and random ciphertexts in `lib/tools/aes.test.ts`". There is no such file, and there never was one in this repository's history. The verification that does exist is the FIPS-197 appendix C.3 AES-256 vector inside `sqlcipher.test.ts` plus the five SQLCipher fixtures, which is a stronger check than a random-key comparison would have been.

## The APK that is still on the phone

The fourth commit is [`dbbc851`](https://github.com/tux-dot-fan/webadb-online/commit/dbbc8518dee2bf3efdbe35b577c313ae794871dc), "tools: make the uninstall list usable with a phone in your hand", and it is the same subject again: a number on screen that does not mean what it appears to mean.

`pm uninstall --user 0` does not delete the system APK. It frees the app's data and any update downloaded since it shipped; the original APK stays on the read-only system partition — which is, of course, exactly what makes the one-click restore work. The panel now says that instead of presenting the APK size as reclaimed disk.

Three other things came out of the same round of feedback. The list was 96 stacked cards, so the Apply button was several screens above the list it applied to; it is now a fixed-height window that scrolls on its own, with a sticky header on the catalogue table beside it. "Tick some boxes, then find Apply" was backwards, so every row now carries its own buttons, its own spinner, its own result and its own undo, and packages outside the safest tier ask once, inline, in the row.

And the sizes: reading one APK's size per package meant a hundred round trips over ADB for a phone with a hundred preinstalled packages. Now the sizes come from a batched `stat -c '%s %n'` call — chunked at forty paths at a time so the command line stays under the kernel's argument limit, because a few hundred system APKs overflow it in one go and the failure is a silent empty result:

```ts
async getPackageSizes(apkPaths: string[]): Promise<Map<string, number>> {
  const s = this.requireSession();
  const sizes = new Map<string, number>();
  const CHUNK = 40;
  for (let i = 0; i < apkPaths.length; i += CHUNK) {
    const chunk = apkPaths.slice(i, i + CHUNK);
    const quoted = chunk
      .map((p) => `'${p.replace(/'/g, "'\\''")}'`)
      .join(" ");
    ...
```

## The Monday sweep: Chrome 161 branches, Direct Sockets does not

It is Monday, so the weekly Chrome sweep ran.

The Direct Sockets verdict has not changed in any way that matters. The WICG repository's last commit is still [`a75fe71`](https://github.com/WICG/direct-sockets/commit/a75fe71) from 10 July, and nothing has moved in the seven days since. On ChromeStatus, the "Direct Sockets API" entry ([6398297361088512](https://cr-status.appspot.com/feature/6398297361088512)) was last updated on 14 January 2025 and still shows a single desktop milestone, 131, with no Android milestone and no origin trial. The permission-policy merger entry is still marked "Proposed" with a 151 desktop milestone, even though Chrome 151 shipped the merger back in July — the third time this blog has noted that entry lagging behind the binary.

Chrome itself moved, though, and moved in a direction that is worth recording. Chrome 159 went stable on 8 December with the WebTransport stack this blog has been tracking for a month. Chrome 160 is on Beta, scheduled for 5 January 2027, and Chrome 161 branched from `main` today, 14 December, reaching Beta on the 16th and Stable on 19 January 2027. The Chrome 161 notes are on ChromeStatus now, and the origin trials there are "js-profiling in dedicated workers" — no Direct Sockets trial, no IWA trial, nothing that moves the API closer to an ordinary tab.

One practical note for anyone following the notes: release notes for Chrome 155 and later have moved off `developer.chrome.com/release-notes/` to ChromeStatus, and the per-milestone pages for 159, 160 and 161 all return 404 on the old path.

## What this means for webadb.online

The HID work is upstream and not ours yet, and it is worth being precise about why: webadb drives an Android phone over WebUSB, and the phone is the ADB host, not an HID accessory. The AOA library exists so that a browser can present itself to a phone as a keyboard, a mouse, a gamepad or a touchscreen — the reverse of the direction webadb usually works in. Nothing in today's webadb changes because of commit `03e41d8`.

What does change is the shape of the thinking, and this week's own commits are the evidence. The connect flow now distinguishes "the user cancelled the chooser" from "the transport failed", with a distinct error type and a checklist for the former. The SQLCipher decoder distinguishes "this decrypted" from "this is a database", by checking five structural facts instead of trusting the absence of an exception. The uninstall panel distinguishes "the APK size" from "the space you got back", and says so. Each of those is a small, unglamorous bit of state kept on purpose.

The export tool that landed on top of them — [`a2426da`](https://github.com/tux-dot-fan/webadb-online/commit/a2426daf70b340c3f5e0950ecdd1fd6e96383e73) — reads SMS and call logs through `content query --uri content://sms` and `content://call_log`, reads a WeChat database out of a rooted phone, decrypts it in the page, and queries it with `sql.js` — SQLite compiled to WebAssembly, 688 KB of `.wasm` plus a 64 KB glue script copied out of the npm package at build time and loaded only when a database is actually opened. Nothing is uploaded: the message bodies, contact names and file indexes never leave the machine, and the analytics events carry counts only.

It also has exactly one write, and it is deliberately the narrow one. Importing SMS back onto the phone uses `content insert` with the original timestamp, so a restored message lands in its original place in the thread rather than at the bottom as "now":

```ts
export function buildInsertSmsCommand(message: SmsMessage): string {
  return [
    "content insert",
    "--uri content://sms",
    `--bind address:s:${shellQuote(message.address)}`,
    `--bind body:s:${shellQuote(message.body)}`,
    `--bind date:l:${message.date}`,
    "--bind type:i:1",
    `--bind read:i:${message.read ? 1 : 0}`,
    `--bind thread_id:i:${message.threadId}`,
  ].join(" ");
}
```

`type:i:1` is inbox, because a restored message is history, not a message the phone claims to have sent.

The parsing on the way in has the same shape as the rest of this week. `content query` prints rows as `Row: 0 _id=1, address=+155…, body=Hello there, date=…`, and the body is printed raw, so a message containing a comma or a newline breaks naive comma-splitting. The parser therefore splits records on the `Row: <n> ` prefix rather than on newlines, and treats a comma as a separator only when an identifier and an `=` follow it.

The tool ships at `/tools/export-messages/`, with the Chinese and Japanese variants at `/tools/zh-CN/export-messages/` and `/tools/ja/export-messages/`, its own sitemap entries in all three, and the tools index rewritten so each tool carries its own name and summary instead of the list repeating one entry three times.

## What did not happen

- **No new commits on upstream `main`.** `a62aacc` from 20 November is still the head of `yume-chan/ya-webadb`; everything new is on the `feat/hid-touchscreen` branch.
- **PR #882 is still open**, now with three commits, +1294 / −372 across 12 files, `mergeable_state: clean`, and 15 inline review comments.
- **No new release.** `v3.0.0-beta.5` (6 November) is still the newest tag, `@yume-chan/aoa` is still at `3.0.0-beta.5` on the `beta` tag, and `latest` still points at `1.0.0`. Our lockfile is on `^3.0.0-beta.1`.
- **The Direct Sockets API did not move.** No origin trial, no Android milestone, no new spec commit, no vendor signal change. The WICG repository has been quiet for five months.
