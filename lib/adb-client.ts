/**
 * ADB session — wraps @yume-chan/adb 3.0 + WebUSB transport.
 *
 * Lives entirely client-side. Browser must support WebUSB (Chrome, Edge, Opera
 * on desktop; not Safari/Firefox) and the page must be served cross-origin
 * isolated (COOP/COEP headers, see next.config.mjs).
 *
 * Authentication flow (matches @yume-chan/adb 3.0):
 *   1. manager.requestDevice() → AdbDaemonWebUsbDevice | undefined (user cancel)
 *   2. device.connect() → AdbDaemonConnection (raw byte pair)
 *   3. adbDaemonAuthenticate({ serial, connection, credentialManager })
 *      → fully-negotiated transport (handshake + banner + maxPayloadSize)
 *   4. new Adb(transport) → high-level API
 */

import { Adb, adbDaemonAuthenticate, AdbDaemonTransport, escapeArg } from "@yume-chan/adb";
import {
  installRootTransport,
  type RootTransport,
  type RootVia,
} from "./root-mode";
import {
  CHARGING_METHODS,
  parseChargingDeviceProps,
  parseChargingNodes,
  parseChargingXmNodes,
  chargingNodeWriteValue,
  pickChargingNode,
  type ChargingProbe,
  type ChargingNode,
} from "./charging-control";
import {
  AdbDaemonWebUsbDevice,
  AdbDaemonWebUsbDeviceManager,
  AdbDefaultInterfaceFilter,
  mergeDefaultAdbInterfaceFilter,
} from "@yume-chan/adb-daemon-webusb";
import {
  AdbWebCryptoCredentialManager,
  TangoLocalStorage,
} from "@yume-chan/adb-credential-web";
/**
 * Thrown when the WebUSB chooser closed without a device being picked —
 * the user cancelled, or nothing matched. Distinct from a transport
 * failure so the UI can show a checklist instead of a stack-trace-ish
 * message.
 */
export class NoDeviceSelectedError extends Error {
  constructor() {
    super("No device was selected.");
    this.name = "NoDeviceSelectedError";
  }
}

export type ConnectionState =
  | { kind: "disconnected" }
  | { kind: "requesting" }
  | { kind: "connecting"; deviceLabel: string }
  | { kind: "connected"; serial: string; banner: string }
  | { kind: "error"; message: string };

/**
 * What the device says about running adbd with root permissions.
 *
 * `adb root` works by asking adbd to restart itself as root. On the
 * device side that request is gated on exactly one thing:
 *
 *   void restart_root_service(unique_fd fd) {
 *       if (getuid() == 0) { "adbd is already running as root" }
 *       if (!__android_log_is_debuggable()) { "cannot run as root in production builds" }
 *       SetProperty("service.adb.root", "1"); "restarting adbd as root"
 *   }
 *
 * `__android_log_is_debuggable()` reads `ro.debuggable`, so a device
 * that is not debuggable can never grant the request — there is no point
 * offering the button there.
 */
export type RootCapability =
  | { kind: "already-root" }
  | { kind: "possible" }
  /**
   * `hasSu` separates the two reasons a device can have root *access*
   * without letting adbd have it: Magisk-style `su` on a production
   * build is the common case, and it is worth naming, because that is
   * the door this app does not knock on.
   */
  | { kind: "impossible"; reason: string; hasSu: boolean };

export interface AdbSession {
  readonly adb: Adb;
  /** USB device — null when the session is over TCP. */
  readonly device: AdbDaemonWebUsbDevice | null;
  /** Underlying daemon transport (for diagnostics / disconnect). */
  readonly transport?: AdbDaemonTransport;
  readonly disconnected: Promise<void>;
}

/**
 * Pass-through: don't filter by vendorId. The ya-webadb `AdbDefaultInterfaceFilter`
 * (classCode=0xFF, subclassCode=0x42, protocolCode=1) is the official Android
 * ADB interface class — it matches every compliant Android device, regardless
 * of OEM. Earlier versions of this file listed ~25 vendor IDs, but every such
 * list is necessarily incomplete (new OEMs appear, carriers rebadge devices
 * under their own USB IDs, debug ROMs use random IDs). Forcing a vendor
 * whitelist silently hides devices from the chooser dialog, which then
 * reports "no compatible devices found" to the user. The browser still
 * requires the user to manually pick a device, so leaving it open is safe.
 */
const ADB_DEFAULT_FILTERS = mergeDefaultAdbInterfaceFilter(undefined);

/**
 * ADB host authentication. The adb protocol requires the host to hold an
 * RSA 2048 private key (the public counterpart is sent to the device during
 * the handshake so the device can verify a later `signature` challenge).
 *
 * webadb.online has no backend, so the key is generated in-browser via Web
 * Crypto and persisted in localStorage. The same key survives across
 * reloads, so the device only prompts the user to approve the host on the
 * FIRST connection. Subsequent reconnects use the stored key and the device
 * trusts it automatically (the user already tapped "Always allow" once).
 *
 * 3.0 implementation: `AdbWebCryptoCredentialManager` from
 * `@yume-chan/adb-credential-web`. It generates a fresh RSA-2048 key on
 * first connect, persists the PKCS#8 PrivateKeyInfo bytes (base64-encoded)
 * to localStorage via `TangoLocalStorage`, and on reconnect reads it back
 * and feeds the whole PKCS#8 buffer to `rsaParsePrivateKey` — which uses
 * fixed offsets (n at byte 38, d at byte 303) that line up exactly with
 * PKCS#8 PrivateKeyInfo for an RSA-2048 key with e=65537.
 *
 * Privacy: the key never leaves the browser. It is stored in localStorage
 * (origin-scoped), not transmitted. Clearing browser storage forces
 * regeneration on the next connection, which will require the user to tap
 * "Allow" on the device dialog again.
 */
const ADB_KEY_STORAGE_KEY = "webadb.online:adbd-rsa-credential";
const ADB_KEY_NAME = "webadb.online";

const CREDENTIAL_MANAGER = new AdbWebCryptoCredentialManager(
  new TangoLocalStorage(ADB_KEY_STORAGE_KEY),
  ADB_KEY_NAME,
);

/**
 * Push a browser File to a device path without ever holding it in
 * memory.
 *
 * The File is read in slices and streamed into the sync service, so the
 * memory use stays flat however big the file is — a 1 GB upload costs
 * the same as a 1 MB one. (Reading the whole file into an ArrayBuffer
 * first, which is what this replaced, needs the file's size in RAM
 * *twice* and fails outright on a big file.)
 *
 * `onProgress` is called with the bytes sent so far. Aborting through
 * `signal` stops the transfer early; the device is then left with a
 * truncated file, so the caller should delete it.
 *
 * Returns the number of bytes the device accepted.
 */
export async function pushFileToDevice(
  adb: Adb,
  remotePath: string,
  file: File,
  options: {
    onProgress?: (sent: number, total: number) => void;
    signal?: AbortSignal;
  } = {},
): Promise<number> {
  const CHUNK = 1024 * 1024;
  let sent = 0;
  let readError: unknown = null;

  const source = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (options.signal?.aborted) {
        controller.close();
        return;
      }
      const start = sent;
      if (start >= file.size) {
        controller.close();
        return;
      }
      const end = Math.min(file.size, start + CHUNK);
      let buf: Uint8Array;
      try {
        buf = new Uint8Array(await file.slice(start, end).arrayBuffer());
      } catch (e) {
        // Do not *error* the stream: the sync service would then wait
        // for a response that never comes. Closing it ends the
        // transfer with a truncated file, and the error is raised
        // below instead.
        readError = e;
        controller.close();
        return;
      }
      sent = end;
      controller.enqueue(buf);
      options.onProgress?.(sent, file.size);
    },
  });

  await adb.sync.write({
    filename: remotePath,
    file: source as unknown as Parameters<typeof adb.sync.write>[0]["file"],
  });

  if (readError) throw readError;
  return sent;
}

/** On-device app catalog helper; served from public/ and pushed over ADB. */
const APP_INDEX_HELPER_URL = "/app-index/webadb-appindex-v2.dex";
const APP_INDEX_HELPER_PATH = "/data/local/tmp/webadb-appindex-v2.dex";

export class AdbClient {
  private manager: AdbDaemonWebUsbDeviceManager | null = null;
  private session: AdbSession | null = null;
  /** Lazily-pushed on-device AppIndex dex (labels/versions/icons). */
  private appIndexReady: Promise<void> | null = null;
  private listeners = new Set<(s: ConnectionState) => void>();
  private state: ConnectionState = { kind: "disconnected" };
  /**
   * Whether the whole session is running as root, and through which
   * door. Swapping the services on the `Adb` instance (see
   * `lib/root-mode.ts`) is what makes every panel root at once, so this
   * is one flag rather than a per-feature option.
   */
  private rootMode: { active: boolean; via: RootVia | null } = {
    active: false,
    via: null,
  };
  private rootTransport: RootTransport | null = null;
  /**
   * The previous reading of the power counter, for the methods that
   * publish a running total and have to be differenced over time.
   */
  private powerPrev: { key: string; values: number[]; at: number } | null =
    null;

  isSupported(): boolean {
    return typeof navigator !== "undefined" && "usb" in navigator;
  }

  getState(): ConnectionState {
    return this.state;
  }

  getSession(): AdbSession | null {
    return this.session;
  }

  getRootMode(): { active: boolean; via: RootVia | null } {
    return this.rootMode;
  }

  /**
   * Turn on root for everything: shell commands, the terminal's pty, and
   * the file operations that the sync service used to do.
   *
   * Two doors, tried in the order that costs the least:
   *
   *   1. adbd is already root (`id -u` == 0) — nothing to wrap.
   *   2. `su`. This is the first `su` call, so it is what raises the
   *      permission prompt on the phone; asking here means the prompt
   *      appears because the user clicked, not out of nowhere.
   */
  async enableRootMode(): Promise<{ ok: boolean; message: string }> {
    if (this.rootMode.active) {
      return { ok: true, message: "Root mode is already on." };
    }
    const s = this.requireSession();

    try {
      const uid = (await spawnText(s.adb, ["id", "-u"])).trim();
      if (uid === "0") {
        this.setRootMode({ active: true, via: "adbd" });
        return { ok: true, message: "adbd is already running as root." };
      }
    } catch {
      // Not fatal — fall through to su.
    }

    let out = "";
    try {
      out = await withTimeout(
        spawnText(s.adb, ["su", "-c", escapeArg("id -u")]),
        SU_TIMEOUT_MS,
        "su did not answer. Confirm the prompt on the device, then try again.",
      );
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }

    if (out.trim() !== "0") {
      const said = out.trim();
      return {
        ok: false,
        message: said
          ? `su did not give a root shell: “${said}”`
          : "su exited without giving a root shell — the request was probably denied.",
      };
    }

    this.rootTransport = installRootTransport(s.adb);
    this.setRootMode({ active: true, via: "su" });
    return {
      ok: true,
      message: "Commands and file operations now run through su.",
    };
  }

  /** Put the session back to the normal, unprivileged services. */
  disableRootMode(): void {
    this.rootTransport?.restore();
    this.rootTransport = null;
    this.setRootMode({ active: false, via: null });
  }

  subscribe(fn: (s: ConnectionState) => void): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => {
      this.listeners.delete(fn);
    };
  }

  /**
   * Reconnect to a device the user has already granted this site access
   * to, without opening the chooser.
   *
   * WebUSB remembers a grant per origin. When the phone is plugged in and
   * already authorised, this connects silently — which is what a returning
   * user expects: they open the tool with the phone on the desk and it is
   * simply there. Returns false when nothing is granted yet, so the caller
   * can fall back to the chooser.
   */
  async tryReconnect(): Promise<boolean> {
    if (!this.isSupported() || this.session) return false;
    this.manager ??= new AdbDaemonWebUsbDeviceManager(navigator.usb);
    try {
      const devices = await this.manager.getDevices({
        filters: ADB_DEFAULT_FILTERS,
      });
      if (devices.length === 0) return false;
      await this.connectToDevice(devices[0]);
      return true;
    } catch {
      this.session = null;
      this.appIndexReady = null;
      this.setState({ kind: "disconnected" });
      return false;
    }
  }

  async connect(): Promise<void> {
    if (!this.isSupported()) {
      throw new Error(
        "WebUSB is not supported in this browser. Use Chrome, Edge, or Opera on desktop.",
      );
    }
    if (this.session) return;

    this.setState({ kind: "requesting" });
    try {
      this.manager ??= new AdbDaemonWebUsbDeviceManager(navigator.usb);
      // Exactly ONE chooser per press.
      //
      // This used to re-prompt without filters when the first one came back
      // empty. That looked like a hang rather than a retry: the second
      // dialog is identical to the first, the button still says "waiting for
      // device", and a user who dismissed the first one sees no change at
      // all. If the chooser returns nothing we now stop, and the caller
      // explains what to check.
      const device = await this.manager.requestDevice({
        filters: ADB_DEFAULT_FILTERS,
      });
      if (!device) {
        this.setState({ kind: "disconnected" });
        throw new NoDeviceSelectedError();
      }

      await this.connectToDevice(device);
    } catch (err) {
      this.session = null;
      this.appIndexReady = null;
      this.setState({ kind: "disconnected" });
      // Keep the "nothing was picked" case distinguishable — the tool
      // renders a checklist for it instead of a raw error line.
      if (err instanceof NoDeviceSelectedError) throw err;
      throw new Error(err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Connect the transport to a device that is already chosen.
   *
   * Split out of {@link connect} so the reconnect-after-root path can
   * reuse it with a device it picked up itself.
   */
  private async connectToDevice(device: AdbDaemonWebUsbDevice): Promise<void> {
    const label = device.name || "Android device";
    this.setState({ kind: "connecting", deviceLabel: label });

    const connection = await device.connect();
    const transport = await adbDaemonAuthenticate({
      serial: device.serial,
      connection,
      credentialManager: CREDENTIAL_MANAGER,
    });

    const adb = new Adb(transport);
    const session: AdbSession = {
      adb,
      device,
      disconnected: this.watchDisconnect(device, transport),
    };
    this.session = session;

    this.setState({
      kind: "connected",
      serial: adb.serial,
      banner: `${adb.banner.product} ${adb.banner.model} (${adb.banner.device})`,
    });
  }

  /** Disconnect from the current session (USB or TCP). */
  async disconnect(): Promise<void> {
    const s = this.session;
    if (!s) return;
    this.session = null;
      this.appIndexReady = null;
    // The counters belonged to that device.
    this.powerPrev = null;
    try {
      await s.adb.close();
    } catch {
      // best-effort
    }
    this.setState({ kind: "disconnected" });
  }

  /**
   * Switch to a different device: tears down the current session, then prompts
   * for a new one. Equivalent to disconnect() + connect() but exposed as a
   * single user-facing operation so the UI can label it correctly.
   */
  async switchDevice(): Promise<void> {
    await this.disconnect();
    return this.connect();
  }

  /**
   * Ask the device whether adbd can be restarted with root permissions.
   *
   * One command, three facts: the shell's uid, `ro.debuggable` and the
   * build type. `ro.debuggable` is the exact property adbd checks, so
   * this is not a guess — it is the same gate.
   */
  async getRootCapability(): Promise<RootCapability> {
    const s = this.requireSession();
    let out = "";
    try {
      out = await spawnText(s.adb, [
        "sh",
        "-c",
        escapeArg(
          "echo UID=$(id -u 2>/dev/null); " +
            "echo DBG=$(getprop ro.debuggable 2>/dev/null); " +
            "echo TYPE=$(getprop ro.build.type 2>/dev/null); " +
            // Existence only — running `su -c id` would put a permission
            // prompt on the phone just to answer a menu question.
            "echo SU=$(command -v su 2>/dev/null)",
        ),
      ]);
    } catch {
      return {
        kind: "impossible",
        reason: "could not read the device properties",
        hasSu: false,
      };
    }
    const pick = (key: string) =>
      out
        .split("\n")
        .map((l) => l.trim())
        .find((l) => l.startsWith(`${key}=`))
        ?.slice(key.length + 1)
        .trim() ?? "";

    const uid = pick("UID");
    const debuggable = pick("DBG");
    const buildType = pick("TYPE");
    const hasSu = pick("SU") !== "";

    if (uid === "0") return { kind: "already-root" };
    // `ro.debuggable=1` is what adbd checks; userdebug/eng builds always
    // have it, so the build type is a belt-and-braces second signal.
    if (debuggable === "1" || buildType === "userdebug" || buildType === "eng") {
      return { kind: "possible" };
    }
    return {
      kind: "impossible",
      reason: buildType
        ? `${buildType} build — adbd refuses to run as root`
        : "this build does not allow adbd to run as root",
      hasSu,
    };
  }

  /**
   * Ask adbd to restart itself with root permissions — the protocol-level
   * equivalent of `adb root`.
   *
   * adbd answers with one line and then, if it agreed, restarts, which
   * drops the USB connection. The socket can therefore die before the
   * text arrives, so this reads what it can and never throws on a
   * dropped connection.
   */
  async requestAdbdRoot(): Promise<string> {
    const s = this.requireSession();
    const socket = await s.adb.createSocket("root:");
    const decoder = new TextDecoder();
    let text = "";
    const reader = socket.readable.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
    } catch {
      // adbd restarted while answering — keep whatever arrived.
    } finally {
      try {
        reader.releaseLock();
      } catch {
        // ignore
      }
    }
    return text.trim();
  }

  /**
   * Reconnect to the device after adbd restarted.
   *
   * `navigator.usb.requestDevice()` needs a user gesture, which is gone
   * by the time the device comes back, but already-granted devices can
   * be picked up with `getDevices()` — no chooser. The device takes a
   * moment to re-enumerate, so this retries for a while.
   */
  async reconnectGrantedDevice(attempts = 10, delayMs = 1200): Promise<boolean> {
    if (!this.isSupported()) return false;
    this.manager ??= new AdbDaemonWebUsbDeviceManager(navigator.usb);
    for (let i = 0; i < attempts; i++) {
      try {
        const devices = await this.manager.getDevices();
        if (devices.length > 0) {
          await this.connectToDevice(devices[0]);
          return true;
        }
      } catch {
        // The stale handle is still around, or the device is not back
        // yet — try again.
      }
      await new Promise((r) => setTimeout(r, delayMs));
    }
    return false;
  }

  /**
   * Run `pm list packages -f` and parse the output. Returns a list of
   * `{packageName, apkPath}` records. Used by the App manager panel.
   *
   * `includeSystem` defaults to true (every app on the device). Pass
   * `false` to restrict to third-party (`-3`) apps only — the legacy
   * behaviour, kept for callers that only care about user-installed apps.
   */
  async listInstalledPackages(opts?: { includeSystem?: boolean }): Promise<PackageInfo[]> {
    const s = this.requireSession();
    const includeSystem = opts?.includeSystem !== false;
    const args = ["pm", "list", "packages", "-f"];
    if (!includeSystem) args.push("-3");
    const out = await spawnText(s.adb, args);
    return parsePackageList(out);
  }

  /**
   * Get a single APK's metadata via `aapt2 dump badging`. Returns `null`
   * if aapt2 is missing or the APK can't be read.
   *
   * `aapt2` is available on virtually every modern Android (since API 24);
   * the `package` service also exposes `cmd package list packages -f` which
   * we already use. On older devices where aapt2 isn't on PATH, callers
   * should fall back to just showing the package name.
   */
  /**
   * Push the tiny AppIndex dex once per connection and run it as shell.
   * Returns stdout; callers catch and fall back to aapt2/unzip.
   */
  private async runAppIndex(args: string[]): Promise<string> {
    const s = this.requireSession();
    if (!this.appIndexReady) {
      this.appIndexReady = (async () => {
        const check = await spawnText(s.adb, [
          "sh",
          "-c",
          escapeArg(`[ -f ${APP_INDEX_HELPER_PATH} ] && echo yes || echo no`),
        ]);
        if (check.trim() === "yes") return;
        const response = await fetch(APP_INDEX_HELPER_URL);
        if (!response.ok || !response.body) {
          throw new Error(`AppIndex helper download failed (${response.status})`);
        }
        await s.adb.sync.write({
          filename: APP_INDEX_HELPER_PATH,
          file: response.body as unknown as Parameters<typeof s.adb.sync.write>[0]["file"],
        });
      })().catch((e) => {
        this.appIndexReady = null;
        throw e;
      });
    }
    await this.appIndexReady;
    const cmd =
      `CLASSPATH=${APP_INDEX_HELPER_PATH} app_process / com.webadb.AppIndex ` +
      args.map((a) => escapeArg(a)).join(" ");
    return spawnText(s.adb, ["sh", "-c", escapeArg(cmd)]);
  }

  /**
   * Labels/versions for every installed package via PackageManager in a
   * one-shot app_process helper. Returns an empty map on failure so the
   * App Manager can fall back to aapt2.
   */
  async getInstalledAppMeta(): Promise<Record<string, PackageMeta>> {
    try {
      const out = await this.runAppIndex(["meta"]);
      return parseAppIndexMeta(out);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn("[AppIndex] meta failed", err);
      return {};
    }
  }

  /**
   * Resolve launcher icons (adaptive icons included) for a batch of
   * packages in one app_process invocation. Batching matters: starting
   * the helper costs ~0.5–1s per call, so fetching one icon per process
   * makes a 30-row list appear empty for many seconds.
   *
   * Returns package → PNG bytes; packages with no icon are omitted so
   * callers can fall back to APK unzip extraction.
   */
  async getPackageIconsFromAppIndex(
    packageNames: string[],
  ): Promise<Record<string, Uint8Array>> {
    const valid = [...new Set(packageNames.filter((p) => /^[A-Za-z0-9_.]+$/.test(p)))];
    const result: Record<string, Uint8Array> = {};
    if (valid.length === 0) return result;
    try {
      const out = await this.runAppIndex(["icons", ...valid]);
      for (const raw of out.split("\n")) {
        const line = raw.trim();
        if (!line.startsWith("I\t")) continue;
        const p = line.split("\t");
        if (p.length < 3) continue;
        const pkg = base64ToUtf8(p[1]);
        if (!pkg) continue;
        const bytes = base64ToBytes(p[2]);
        if (bytes && isRasterImage(bytes)) result[pkg] = bytes;
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn("[AppIndex] icons failed", err);
    }
    return result;
  }

  /** Single-package convenience wrapper around the batch helper. */
  async getPackageIconFromAppIndex(packageName: string): Promise<Uint8Array | null> {
    const res = await this.getPackageIconsFromAppIndex([packageName]);
    return res[packageName] ?? null;
  }

  /**
   * Extract the app's launcher icon as raw image bytes (PNG / WebP).
   *
   * Two-stage strategy:
   *   1. `unzip -Z1 <apk> | grep ic_launcher` lists every entry whose
   *      path mentions `ic_launcher` (covers `ic_launcher`,
   *      `ic_launcher_round`, `ic_launcher_foreground`, all DPI buckets).
   *      `-Z1` prints one entry per line with no header — grep-friendly.
   *      This works on every ROM that ships `unzip` (toybox / busybox).
   *      We deliberately do NOT use `aapt2 dump badging` here: aapt2 is
   *      absent from many OEM ROMs (MIUI, ColorOS, OneUI) and on stock
   *      AOSP its path is `/system/bin/aapt2` which isn't on the default
   *      shell PATH.
   *   2. For each candidate (raster first by ascending DPI, XML last)
   *      run `unzip -p <apk> <entry>`. Sniff the magic bytes; if they
   *      look like a raster image, return them. Skip XML adaptive
   *      icons (browsers can't render them).
   *
   * Returns `null` if no candidate yields a raster payload. Callers
   * fall back to the colored-letter avatar in that case.
   */
  async getPackageIcon(apkPath: string): Promise<Uint8Array | null> {
    const s = this.requireSession();
    let candidates: string[];
    try {
      const list = await spawnText(s.adb, [
        "sh", "-c", escapeArg(`unzip -Z1 '${apkPath.replace(/'/g, "'\\''")}' | grep -E 'ic_launcher'`),
      ]);
      candidates = list.split("\n").map((l) => l.trim()).filter(Boolean);
      // Sort: raster first (smallest DPI bucket wins), XML last.
      candidates.sort((a, b) => {
        const aXml = a.endsWith(".xml") ? 1 : 0;
        const bXml = b.endsWith(".xml") ? 1 : 0;
        if (aXml !== bXml) return aXml - bXml;
        // Prefer smaller DPI buckets (mdpi=160) before larger ones.
        const aMdpi = /mipmap-mdpi/.test(a) ? 0 : /mipmap-hdpi/.test(a) ? 1 : /mipmap-xhdpi/.test(a) ? 2 : /mipmap-xxhdpi/.test(a) ? 3 : /mipmap-xxxhdpi/.test(a) ? 4 : 5;
        const bMdpi = /mipmap-mdpi/.test(b) ? 0 : /mipmap-hdpi/.test(b) ? 1 : /mipmap-xhdpi/.test(b) ? 2 : /mipmap-xxhdpi/.test(b) ? 3 : /mipmap-xxxhdpi/.test(b) ? 4 : 5;
        return aMdpi - bMdpi;
      });
    } catch {
      return null;
    }
    if (candidates.length === 0) return null;

    for (const entry of candidates) {
      try {
        const bytes = await spawnBinary(s.adb, ["unzip", "-p", apkPath, entry]);
        if (!bytes || bytes.length === 0) continue;
        if (isRasterImage(bytes)) return bytes;
      } catch {
        // unzip exits non-zero if the entry is absent. Keep trying.
      }
    }
    return null;
  }

  async getPackageMeta(apkPath: string): Promise<PackageMeta | null> {
    const s = this.requireSession();
    try {
      const out = await spawnText(s.adb, [
        "aapt2",
        "dump",
        "badging",
        apkPath,
      ]);
      return parseAaptBadging(out);
    } catch {
      return null;
    }
  }

  /**
   * Detailed package info from `dumpsys package`. Returns parsed fields we
   * care about: version, install/update times, enabled state, granted
   * permissions, target/compile SDK, primary ABI, code path. Unavailable
   * fields are simply absent from the returned object.
   */
  async getPackageDetails(pkg: string): Promise<PackageDetails | null> {
    const s = this.requireSession();
    try {
      const out = await spawnText(s.adb, ["dumpsys", "package", pkg]);
      return parseDumpsysPackage(out, pkg);
    } catch {
      return null;
    }
  }

  /**
   * APK size on disk in bytes. Returns null if we can't determine it
   * (the file may not exist for disabled/system-stub packages).
   */
  async getPackageSize(apkPath: string): Promise<number | null> {
    const s = this.requireSession();
    try {
      // `stat -c %s <path>` prints just the size.
      const out = await spawnText(s.adb, [
        "stat",
        "-c",
        "%s",
        escapeArg(apkPath),
      ]);
      const n = Number.parseInt(out.trim(), 10);
      return Number.isFinite(n) ? n : null;
    } catch {
      return null;
    }
  }

  /**
   * APK sizes for many packages in **one** round trip.
   *
   * `stat -c '%s %n' a.apk b.apk …` prints "<bytes> <path>" per file, so a
   * device with 100 preinstalled packages costs one shell call instead of
   * 100. The paths are batched so the command line stays well under the
   * kernel's argument limit (a few hundred system APKs would overflow it
   * in one go, and the failure is a silent empty result).
   *
   * Packages whose APK is missing (disabled stubs, split-only installs)
   * simply have no entry in the returned map.
   */
  async getPackageSizes(apkPaths: string[]): Promise<Map<string, number>> {
    const s = this.requireSession();
    const sizes = new Map<string, number>();
    const CHUNK = 40;
    for (let i = 0; i < apkPaths.length; i += CHUNK) {
      const chunk = apkPaths.slice(i, i + CHUNK);
      const quoted = chunk
        .map((p) => `'${p.replace(/'/g, "'\\''")}'`)
        .join(" ");
      try {
        const out = await spawnText(s.adb, [
          "sh",
          "-c",
          escapeArg(`stat -c '%s %n' ${quoted} 2>/dev/null`),
        ]);
        for (const line of out.split("\n")) {
          const m = /^(\d+)\s+(.+)$/.exec(line.trim());
          if (!m) continue;
          const n = Number.parseInt(m[1], 10);
          if (Number.isFinite(n)) sizes.set(m[2], n);
        }
      } catch {
        // One missing path must not lose the rest of the chunk.
      }
    }
    return sizes;
  }

  /**
   * Clear all data for a package (`pm clear`). Returns true on success.
   */
  async clearAppData(packageName: string): Promise<boolean> {
    const s = this.requireSession();
    try {
      const out = await spawnText(s.adb, ["pm", "clear", packageName]);
      return /Success/i.test(out);
    } catch {
      return false;
    }
  }

  /**
   * Enable / disable a package. `state` is "user" (default), "default",
   * or one of the android.content.pm.ComponentPackageState values. Most
   * users just want true / false — pass "default" or "user" to enable.
   */
  async setPackageEnabled(
    packageName: string,
    enabled: boolean,
  ): Promise<boolean> {
    const s = this.requireSession();
    const args = enabled
      ? ["pm", "enable", packageName]
      : ["pm", "disable-user", packageName];
    try {
      const out = await spawnText(s.adb, args);
      return !/error|failure/i.test(out);
    } catch {
      return false;
    }
  }

  /**
   * Read `/proc/stat` — single sample. Returns per-CPU stats and an
   * aggregate "cpu" line. Used by the System Monitor General tab to draw
   * usage bars.
   *
   * Format of `/proc/stat`:
   *   cpu  user nice system idle iowait irq softirq steal guest guest_nice
   *   cpu0 user nice system idle iowait irq softirq steal guest guest_nice
   *   cpu1 ...
   *   cpusum is the aggregate (the first unnumbered "cpu" line).
   * Times are in "USER_HZ" units (typically 100 = 1 sec on Android).
   */
  async getCpuStats(): Promise<CpuStats> {
    const s = this.requireSession();
    const out = await spawnText(s.adb, ["cat", "/proc/stat"]);
    return parseProcStat(out);
  }

  /**
   * Read `/proc/meminfo` and return parsed totals. Used by the System
   * Monitor General tab to draw the memory bar and the available /
   * buffers / cached / swap line items.
   *
   * Note: `MemAvailable` only exists on kernel 3.14+; on older kernels
   * we approximate it as `MemFree + Buffers + Cached`.
   */
  /**
   * Read `/proc/net/dev` and return the cumulative byte counters for
   * every interface except loopback. Used by the System Monitor's
   * network chart, which differences two samples into a rate.
   */
  async getNetworkCounters(): Promise<NetCounters> {
    const s = this.requireSession();
    const out = await spawnText(s.adb, ["cat", "/proc/net/dev"]);
    return parseNetDev(out);
  }

  /**
   * Read `/proc/diskstats` and return the cumulative byte counters for
   * the device's block devices. Used by the System Monitor's disk chart.
   */
  async getDiskCounters(): Promise<DiskCounters> {
    const s = this.requireSession();
    try {
      const out = await spawnText(s.adb, ["cat", "/proc/diskstats"]);
      return parseDiskstats(out);
    } catch (e) {
      // SELinux denies /proc/diskstats to the shell UID on some ROMs.
      // The same counters live in the per-device stat files under
      // /sys/block, so try there before giving up. The loop prints the
      // device name before the numbers, because a bare cat of the block
      // devices does not say which device each line came from and dm-*
      // has to be filtered out.
      const out = await spawnText(s.adb, [
        'for d in /sys/block/*; do echo "${d##*/} $(cat $d/stat 2>/dev/null)"; done',
      ]);
      const fallback = parseSysBlockStat(out);
      if (fallback) return fallback;
      throw e;
    }
  }

  /**
   * Per-core CPU clock speeds, in kHz, in core order.
   *
   * `scaling_cur_freq` is the governor's current target and is what the
   * kernel actually reports as "the frequency" on nearly every device;
   * `cpuinfo_cur_freq` is the fallback where that file is missing. A core
   * that is offline has no file at all and is left out rather than
   * reported as 0 — a 0 MHz core would draw a false cliff in the chart.
   *
   * `cpuinfo_max_freq` comes along so the chart can scale itself: on a
   * big.LITTLE device the two clusters have different ceilings and an
   * axis drawn to the bigger one would flatten the little cores.
   */
  async getCpuFrequencies(): Promise<CpuFreq[]> {
    const s = this.requireSession();
    const out = await spawnText(s.adb, [
      "for d in /sys/devices/system/cpu/cpu*/cpufreq; do " +
        "[ -d \"$d\" ] || continue; " +
        "c=${d%/cpufreq}; c=${c##*/cpu}; " +
        "cur=$(cat $d/scaling_cur_freq 2>/dev/null || cat $d/cpuinfo_cur_freq 2>/dev/null); " +
        "max=$(cat $d/cpuinfo_max_freq 2>/dev/null); " +
        'if [ -n "$cur" ]; then echo "C $c $cur $max"; fi; done; exit 0',
    ]);
    return parseCpuFreqs(out);
  }

  /**
   * Per-core frequency ceilings plus the selectable frequency table.
   *
   * `scaling_max_freq` is the ceiling the kernel will honour right now;
   * once it is lower than the hardware maximum the core is capped (the
   * UI shows this as locked). Reading is unprivileged on the devices
   * that expose these nodes.
   */
  async getCpuFreqLimits(): Promise<CpuFreqLimit[]> {
    const s = this.requireSession();
    const out = await spawnText(s.adb, [
      "for d in /sys/devices/system/cpu/cpu*/cpufreq; do " +
        "[ -d \"$d\" ] || continue; " +
        "c=${d%/cpufreq}; c=${c##*/cpu}; " +
        "cur=$(cat $d/scaling_cur_freq 2>/dev/null || cat $d/cpuinfo_cur_freq 2>/dev/null); " +
        "max=$(cat $d/cpuinfo_max_freq 2>/dev/null); " +
        "cap=$(cat $d/scaling_max_freq 2>/dev/null); " +
        "min=$(cat $d/scaling_min_freq 2>/dev/null); " +
        "hwmin=$(cat $d/cpuinfo_min_freq 2>/dev/null); " +
        "avail=$(cat $d/scaling_available_frequencies 2>/dev/null || cat $d/scaling_available_freqs 2>/dev/null); " +
        "[ -z \"$avail\" ] && avail=$(awk '{print $1}' $d/stats/time_in_state 2>/dev/null | tr '\\n' ' '); " +
        'if [ -n "$cap" ] && [ -n "$max" ]; then echo "F $c $cur $max $cap $min $hwmin $avail"; fi; done; exit 0',
    ]);
    return parseCpuFreqLimits(out);
  }

  /**
   * Set one core's scaling_max_freq ceiling (in kHz).
   *
   * Writes sysfs directly, so this needs root (or root mode). Restore a
   * core's full speed by passing its cpuinfo_max_freq value.
   */
  private async readCpuMinMax(core: number): Promise<{ min: number; max: number }> {
    const s = this.requireSession();
    const d = `/sys/devices/system/cpu/cpu${core}/cpufreq`;
    const out = await spawnText(s.adb, [
      `cat ${d}/scaling_min_freq 2>/dev/null; echo; cat ${d}/scaling_max_freq 2>/dev/null`,
    ]);
    const parts = out.trim().split(/\s+/).map(Number);
    return {
      min: Number.isFinite(parts[0]) ? parts[0] : 0,
      max: Number.isFinite(parts[1]) ? parts[1] : 0,
    };
  }

  /**
   * Lock a core's maximum frequency (scaling_max_freq), leaving the
   * governor free to scale below it. Also restores scaling_min_freq to
   * its hardware floor so switching out of pinned mode works.
   */
  async setCpuMaxFrequency(core: number, khz: number): Promise<void> {
    if (!Number.isInteger(core) || core < 0 || core > 128) {
      throw new Error(`Invalid CPU core: ${core}`);
    }
    const target = Math.round(khz);
    if (!Number.isFinite(target) || target <= 0) {
      throw new Error(`Invalid CPU frequency: ${khz}`);
    }
    const s = this.requireSession();
    const d = `/sys/devices/system/cpu/cpu${core}/cpufreq`;
    await spawnText(s.adb, [
      `d=${d}; t=${target}; hwmin=$(cat $d/cpuinfo_min_freq 2>/dev/null); ` +
        `if [ -n "$hwmin" ] && [ "$hwmin" -gt 0 ] && [ "$hwmin" -le "$t" ]; then ` +
        `echo "$hwmin" > $d/scaling_min_freq 2>/dev/null || true; fi; ` +
        `echo "$t" > $d/scaling_max_freq; cat $d/scaling_max_freq`,
    ]);
    const got = await this.readCpuMinMax(core);
    if (got.max !== target) {
      throw new Error(
        `Kernel kept scaling_max_freq at ${got.max} kHz instead of ${target} kHz`,
      );
    }
  }

  /**
   * Pin a core to one frequency: both scaling_min_freq and
   * scaling_max_freq are set to the target so the governor cannot move
   * it. The write order depends on whether we are raising or lowering.
   */
  async pinCpuFrequency(core: number, khz: number): Promise<void> {
    if (!Number.isInteger(core) || core < 0 || core > 128) {
      throw new Error(`Invalid CPU core: ${core}`);
    }
    const target = Math.round(khz);
    if (!Number.isFinite(target) || target <= 0) {
      throw new Error(`Invalid CPU frequency: ${khz}`);
    }
    const s = this.requireSession();
    const d = `/sys/devices/system/cpu/cpu${core}/cpufreq`;
    await spawnText(s.adb, [
      `d=${d}; t=${target}; mn=$(cat $d/scaling_min_freq 2>/dev/null); ` +
        `if [ -n "$mn" ] && [ "$t" -lt "$mn" ]; then ` +
        `echo "$t" > $d/scaling_min_freq; echo "$t" > $d/scaling_max_freq; ` +
        `else echo "$t" > $d/scaling_max_freq; echo "$t" > $d/scaling_min_freq; fi`,
    ]);
    const got = await this.readCpuMinMax(core);
    if (got.min !== target || got.max !== target) {
      throw new Error(
        `Kernel kept CPU${core} at ${got.min}–${got.max} kHz instead of ${target} kHz`,
      );
    }
  }

  /** Remove both limits: restore hardware max then hardware min. */
  async unlockCpuFrequency(core: number): Promise<void> {
    if (!Number.isInteger(core) || core < 0 || core > 128) {
      throw new Error(`Invalid CPU core: ${core}`);
    }
    const s = this.requireSession();
    const d = `/sys/devices/system/cpu/cpu${core}/cpufreq`;
    await spawnText(s.adb, [
      `d=${d}; hwmax=$(cat $d/cpuinfo_max_freq 2>/dev/null); ` +
        `hwmin=$(cat $d/cpuinfo_min_freq 2>/dev/null); ` +
        `[ -n "$hwmax" ] && echo "$hwmax" > $d/scaling_max_freq; ` +
        `[ -n "$hwmin" ] && echo "$hwmin" > $d/scaling_min_freq; exit 0`,
    ]);
    const got = await this.readCpuMinMax(core);
    const hw = await spawnText(s.adb, [
      `d=${d}; echo "$(cat $d/cpuinfo_max_freq 2>/dev/null) $(cat $d/cpuinfo_min_freq 2>/dev/null)"`,
    ]);
    const [hwMax, hwMin] = hw.trim().split(/\s+/).map(Number);
    if (
      Number.isFinite(hwMax) &&
      hwMax > 0 &&
      got.max !== hwMax
    ) {
      throw new Error(
        `Kernel kept scaling_max_freq at ${got.max} kHz instead of ${hwMax} kHz`,
      );
    }
    if (Number.isFinite(hwMin) && hwMin > 0 && got.min !== hwMin) {
      throw new Error(
        `Kernel kept scaling_min_freq at ${got.min} kHz instead of ${hwMin} kHz`,
      );
    }
  }

  /**
   * DRAM bus clock via the standard devfreq class.
   *
   * Most SoCs register the memory controller as a devfreq device whose
   * name contains ddr/dram/dmc/bimc/mif (Qualcomm, Exynos, MediaTek).
   * GPU/NPU devfreq nodes are skipped. Returns null when the device does
   * not expose a matching node.
   */
  async getDramFreqInfo(): Promise<DramFreqInfo | null> {
    const s = this.requireSession();
    const out = await spawnText(s.adb, [
      "for d in /sys/class/devfreq/*; do " +
        "[ -d \"$d\" ] || continue; n=${d##*/}; nl=$(echo \"$n\" | tr 'A-Z' 'a-z'); " +
        "case \"$nl\" in *gpu*|*mali*|*kgsl*|*npu*|*bw*|*bandwidth*|*mon*) continue;; esac; " +
        "case \"$nl\" in *ddr*|*dram*|*dmc*|*bimc*|*mif*|*mem*|*m4m*) ;; *) continue;; esac; " +
        "c=$(cat \"$d/cur_freq\" 2>/dev/null); [ -n \"$c\" ] || continue; " +
        "mn=$(cat \"$d/min_freq\" 2>/dev/null); mx=$(cat \"$d/max_freq\" 2>/dev/null); " +
        "av=$(cat \"$d/available_frequencies\" 2>/dev/null || cat \"$d/available_freqs\" 2>/dev/null); " +
        'echo "R|$d|$c|$mn|$mx|$av"; break; done; exit 0',
    ]);
    return parseDramFreqInfo(out);
  }

  private assertDramPath(path: string): string {
    if (!/^\/sys\/[A-Za-z0-9_.,:\/-]+$/.test(path)) {
      throw new Error(`Refusing to touch non-sysfs DRAM path: ${path}`);
    }
    return path;
  }

  private async readDramMinMax(path: string): Promise<{ min: number; max: number }> {
    const s = this.requireSession();
    const d = escapeArg(this.assertDramPath(path));
    const out = await spawnText(s.adb, [
      `cat ${d}/min_freq 2>/dev/null; echo; cat ${d}/max_freq 2>/dev/null`,
    ]);
    const parts = out.trim().split(/\s+/).map(Number);
    return {
      min: Number.isFinite(parts[0]) ? parts[0] : 0,
      max: Number.isFinite(parts[1]) ? parts[1] : 0,
    };
  }

  /** Lower the DRAM bus ceiling (max_freq), clearing any pinned min. */
  async setDramMaxFrequency(path: string, hz: number): Promise<void> {
    const p = this.assertDramPath(path);
    const target = Math.round(hz);
    if (!Number.isFinite(target) || target <= 0) {
      throw new Error(`Invalid DRAM frequency: ${hz}`);
    }
    const s = this.requireSession();
    const d = escapeArg(p);
    await spawnText(s.adb, [
      `d=${d}; t=${target}; hwmin=$(cat "$d/available_frequencies" 2>/dev/null | tr ' ' '\\n' | sort -n | head -1); ` +
        `[ -z "$hwmin" ] && hwmin=$(cat "$d/min_freq" 2>/dev/null); ` +
        `if [ -n "$hwmin" ] && [ "$hwmin" -le "$t" ]; then echo "$hwmin" > "$d/min_freq" 2>/dev/null || true; fi; ` +
        `echo "$t" > "$d/max_freq"; cat "$d/max_freq"`,
    ]);
    const got = await this.readDramMinMax(p);
    if (got.max !== target) {
      throw new Error(
        `Kernel kept DRAM max_freq at ${got.max} Hz instead of ${target} Hz`,
      );
    }
  }

  /** Pin the DRAM bus to one frequency: min_freq = max_freq = target. */
  async pinDramFrequency(path: string, hz: number): Promise<void> {
    const p = this.assertDramPath(path);
    const target = Math.round(hz);
    if (!Number.isFinite(target) || target <= 0) {
      throw new Error(`Invalid DRAM frequency: ${hz}`);
    }
    const s = this.requireSession();
    const d = escapeArg(p);
    await spawnText(s.adb, [
      `d=${d}; t=${target}; mn=$(cat "$d/min_freq" 2>/dev/null); ` +
        `if [ -n "$mn" ] && [ "$t" -lt "$mn" ]; then ` +
        `echo "$t" > "$d/min_freq"; echo "$t" > "$d/max_freq"; ` +
        `else echo "$t" > "$d/max_freq"; echo "$t" > "$d/min_freq"; fi`,
    ]);
    const got = await this.readDramMinMax(p);
    if (got.min !== target || got.max !== target) {
      throw new Error(
        `Kernel kept DRAM at ${got.min}–${got.max} Hz instead of ${target} Hz`,
      );
    }
  }

  /** Restore the DRAM devfreq bounds to the lowest/highest available. */
  async unlockDramFrequency(path: string): Promise<void> {
    const p = this.assertDramPath(path);
    const s = this.requireSession();
    const d = escapeArg(p);
    await spawnText(s.adb, [
      `d=${d}; av=$(cat "$d/available_frequencies" 2>/dev/null); ` +
        `hwmin=$(printf '%s\n' $av | sort -n | head -1); hwmax=$(printf '%s\n' $av | sort -n | tail -1); ` +
        `[ -z "$hwmax" ] && hwmax=$(cat "$d/max_freq" 2>/dev/null); [ -z "$hwmin" ] && hwmin=$(cat "$d/min_freq" 2>/dev/null); ` +
        `[ -n "$hwmax" ] && echo "$hwmax" > "$d/max_freq"; [ -n "$hwmin" ] && echo "$hwmin" > "$d/min_freq"; exit 0`,
    ]);
    const got = await this.readDramMinMax(p);
    const lim = await this.getDramFreqInfo();
    if (lim && lim.path === p) {
      if (got.max !== lim.hwMaxHz) {
        throw new Error(
          `Kernel kept DRAM max_freq at ${got.max} Hz instead of ${lim.hwMaxHz} Hz`,
        );
      }
      if (got.min !== lim.hwMinHz) {
        throw new Error(
          `Kernel kept DRAM min_freq at ${got.min} Hz instead of ${lim.hwMinHz} Hz`,
        );
      }
    }
  }

  /**
   * DRAM bandwidth via devfreq bandwidth monitor nodes.
   *
   * Qualcomm exposes soc:qcom,cpu-llcc-ddr-bw / gpu-ddr-bw, MediaTek and
   * others expose bandwidth devfreq nodes; cur_freq is in kBps for
   * these governors. GPU-only nodes are skipped so the figure describes
   * the memory controller rather than one client's vote. Returns null
   * when the device does not publish such a node.
   */
  async getDramBandwidthInfo(): Promise<DramBandwidthInfo | null> {
    const s = this.requireSession();
    const out = await spawnText(s.adb, [
      "for d in /sys/class/devfreq/*; do " +
        "[ -d \"$d\" ] || continue; n=${d##*/}; nl=$(echo \"$n\" | tr 'A-Z' 'a-z'); " +
        "case \"$nl\" in *bw*|*bandwidth*) ;; *) continue;; esac; " +
        "case \"$nl\" in *gpu*|*mali*|*kgsl*) continue;; esac; " +
        "c=$(cat \"$d/cur_freq\" 2>/dev/null); [ -n \"$c\" ] || continue; " +
        "l=$(cat \"$d/load\" 2>/dev/null); mx=$(cat \"$d/max_freq\" 2>/dev/null); " +
        "av=$(cat \"$d/available_frequencies\" 2>/dev/null); " +
        'echo "B|$d|$n|$c|$l|$mx|$av"; done; exit 0',
    ]);
    return parseDramBandwidthInfo(out);
  }

  /**
   * NPU (or vendor AI accelerator) clock + utilisation from devfreq.
   *
   * Qualcomm calls it npu/cdsp, MediaTek mdla/apu, Exynos/Samsung npu,
   * Kirin npu; names are matched loosely and GPU nodes are excluded.
   * `load` is only present when the devfreq governor publishes it; many
   * mobile NPU drivers expose a clock but no utilisation counter.
   */
  async getNpuFreqInfo(): Promise<NpuFreqInfo | null> {
    const s = this.requireSession();
    const out = await spawnText(s.adb, [
      "for d in /sys/class/devfreq/*; do " +
        "[ -d \"$d\" ] || continue; n=${d##*/}; nl=$(echo \"$n\" | tr 'A-Z' 'a-z'); " +
        "case \"$nl\" in *gpu*|*mali*|*kgsl*) continue;; esac; " +
        "case \"$nl\" in *npu*|*apu*|*mdla*|*nsp*|*cdsp*|*dsp*) ;; *) continue;; esac; " +
        "c=$(cat \"$d/cur_freq\" 2>/dev/null); [ -n \"$c\" ] || continue; " +
        "l=$(cat \"$d/load\" 2>/dev/null); mx=$(cat \"$d/max_freq\" 2>/dev/null); " +
        "av=$(cat \"$d/available_frequencies\" 2>/dev/null); " +
        'echo "N|$d|$n|$c|$l|$mx|$av"; done; exit 0',
    ]);
    return parseNpuFreqInfo(out);
  }

  /**
   * Read every thermal zone the kernel exposes.
   *
   * There is no fixed schema: the zone *names* are whatever the board
   * vendor chose ("cpu-0-0", "soc_thermal", "quiet_therm", "gpu",
   * "battery"), and the count ranges from three to thirty. So the raw
   * zones are returned and the categories are worked out in the panel —
   * guessing here would throw away the one thing that is trustworthy,
   * which is what the kernel calls them.
   */
  async getTemperatures(): Promise<TempZone[]> {
    const s = this.requireSession();
    const out = await spawnText(s.adb, [
      "for z in /sys/class/thermal/thermal_zone*; do " +
        "t=$(cat $z/type 2>/dev/null); v=$(cat $z/temp 2>/dev/null); " +
        '[ -n "$t" ] && [ -n "$v" ] && echo "Z $t $v"; done; exit 0',
    ]);
    return parseThermalZones(out);
  }

  /**
   * Find out whether this device publishes GPU utilisation and clock.
   *
   * There is no Android API for it, only vendor sysfs nodes, and they
   * differ by GPU family. This tries the three families that cover
   * almost everything — Adreno (kgsl), Mali, and the generic devfreq
   * class — and returns the first readable node of each kind. A device
   * with a clock but no utilisation node (common on older Mali) gets a
   * source with `utilPath: null` rather than nothing.
   *
   * `null` means the GPU is not readable at all; the panel then says so
   * instead of drawing an empty chart forever.
   */
  async probeGpuSource(): Promise<GpuSource | null> {
    const s = this.requireSession();
    const utilCandidates = [
      "/sys/class/kgsl/kgsl-3d0/gpu_busy_percentage",
      "/sys/class/kgsl/kgsl-3d0/gpubusy",
      "/sys/class/misc/mali0/device/utilisation",
      "/sys/class/misc/mali0/device/gpu_utilisation",
      "/sys/kernel/ged/hal/gpu_utilization",
    ];
    const freqCandidates = [
      "/sys/class/kgsl/kgsl-3d0/gpuclk",
      "/sys/class/kgsl/kgsl-3d0/devfreq/cur_freq",
      "/sys/class/kgsl/kgsl-3d0/clock",
      "/sys/class/misc/mali0/device/devfreq/cur_freq",
      "/sys/class/misc/mali0/device/clock",
      "/sys/devices/platform/*.mali/devfreq/*.mali/cur_freq",
      "/sys/class/devfreq/*gpu*/cur_freq",
      "/sys/class/devfreq/*.mali/cur_freq",
    ];
    const paths = [...utilCandidates, ...freqCandidates];
    const out = await spawnText(s.adb, [
      // Globs are expanded by the device's shell, so each line names the
      // path that actually exists.
      `for p in ${paths.join(" ")}; do ` +
        '[ -r "$p" ] && echo "P $p"; done; exit 0',
    ]);

    const readable = new Set(
      out
        .split("\n")
        .map((l) => l.trim().replace(/^P /, ""))
        .filter(Boolean),
    );
    if (!readable.size) return null;

    const utilPath = utilCandidates.find((p) => readable.has(p)) ?? null;
    const freqPath =
      freqCandidates.find((p) => readable.has(p)) ??
      [...readable].find((p) => p.includes("gpu") || p.includes("mali")) ??
      null;
    if (!utilPath && !freqPath) return null;

    return {
      utilPath,
      freqPath,
      label: utilPath?.includes("kgsl")
        ? "Adreno"
        : utilPath?.includes("mali") || freqPath?.includes("mali")
          ? "Mali"
          : "GPU",
    };
  }

  /**
   * Read the GPU nodes found by {@link probeGpuSource}. Either half may
   * be null — a device can report a clock without a load figure.
   */
  async readGpu(source: GpuSource): Promise<GpuSample> {
    const s = this.requireSession();
    const parts: string[] = [];
    if (source.utilPath) parts.push(`u=$(cat ${source.utilPath} 2>/dev/null); echo "U $u";`);
    if (source.freqPath) parts.push(`f=$(cat ${source.freqPath} 2>/dev/null); echo "F $f";`);
    parts.push("exit 0");
    const out = await spawnText(s.adb, [parts.join(" ")]);

    let util: number | null = null;
    let mhz: number | null = null;
    for (const raw of out.split("\n")) {
      const line = raw.trim();
      if (line.startsWith("U ")) util = parseGpuUtil(line.slice(2).trim());
      else if (line.startsWith("F ")) mhz = parseGpuClockMhz(line.slice(2).trim());
    }
    if (util === null && mhz === null) return { util: null, mhz: null };
    return { util, mhz };
  }

  /**
   * Find out how this device publishes its power draw.
   *
   * This is a one-off probe: it dumps every power supply the device
   * exposes plus the kernel's powercap zones, then picks the best one.
   * The caller is expected to remember the answer and read that source
   * from then on, instead of paying for the full dump on every poll.
   *
   * Returns null when the device exposes nothing usable.
   */
  async probePowerSource(): Promise<PowerSource | null> {
    const s = this.requireSession();
    // A new probe means a new source, so the counter we were differencing
    // belongs to the previous one.
    this.powerPrev = null;
    const out = await spawnText(s.adb, [
      "for d in /sys/class/power_supply/*; do n=${d##*/}; " +
        "for f in current_now current_avg current_average voltage_now " +
        "voltage_avg voltage_average power_now power_avg energy_now " +
        "energy_avg charge_counter capacity status type; do " +
        'v=$(cat $d/$f 2>/dev/null); ' +
        'if [ -n "$v" ]; then echo "$n $f=$v"; fi; done; ' +
        'cat $d/uevent 2>/dev/null | sed "s/^POWER_SUPPLY_/$n /"; done; ' +
        // The powercap class directory is spelled "power_cap" in the
        // kernel, but the ABI document says "powercap" — try both, and
        // the virtual device tree as the last resort.
        "R=/sys/class/power_cap; [ -d $R ] || R=/sys/class/powercap; " +
        "[ -d $R ] || R=/sys/devices/virtual/powercap; " +
        'for c in $R/*; do [ -d "$c" ] || continue; ' +
        'for z in "$c"/*; do [ -d "$z" ] || continue; ' +
        'echo "PC $z ${c##*/} ${z##*/} ' +
        'name=$(cat $z/name 2>/dev/null) ' +
        'energy_uj=$(cat $z/energy_uj 2>/dev/null) ' +
        'max=$(cat $z/max_energy_range_uj 2>/dev/null) ' +
        'power_uw=$(cat $z/power_uw 2>/dev/null)"; done; done; exit 0',
    ]);
    return pickPowerSource(
      parsePowerSupplies(out),
      parsePowercapZones(out),
    );
  }

  /**
   * Read the battery level independently of the power sensor chosen by
   * {@link probePowerSource}. Some devices only expose powercap zones
   * (which carry no battery percentage), and the fuel gauge is often on
   * a different power_supply entry than the power/current source.
   *
   * Reads every power_supply capacity, preferring type=Battery, then a
   * battery-ish name, then any entry with a plausible 0–100 capacity.
   * Falls back to `dumpsys battery` when sysfs is not readable.
   */
  async readBattery(): Promise<BatteryReading | null> {
    const s = this.requireSession();
    let out = "";
    try {
      out = await spawnText(s.adb, [
        'for d in /sys/class/power_supply/*; do n=${d##*/}; ' +
          'c=$(cat $d/capacity 2>/dev/null); [ -n "$c" ] || continue; ' +
          't=$(cat $d/type 2>/dev/null); s=$(cat $d/status 2>/dev/null); ' +
          'echo "$n|$t|$c|$s"; done; exit 0',
      ]);
    } catch {
      // sysfs may be restricted on some ROMs — try dumpsys below.
    }
    const parsed = parseBatteryReading(out);
    if (parsed) return parsed;
    try {
      const dump = await spawnText(s.adb, ["dumpsys", "battery"]);
      return parseBatteryDumpReading(dump);
    } catch {
      return null;
    }
  }

  /**
   * Probe the device's charging switches.
   *
   * Only paths from the curated CHARGING_METHODS list are touched. The
   * probe reports every node that exists, its current value, and whether
   * the current shell uid can write it; `selected` is the best match for
   * this manufacturer/platform. Writes require root (or root mode).
   */
  async probeChargingControl(): Promise<ChargingProbe> {
    const s = this.requireSession();
    const propCmd =
      "for p in ro.product.manufacturer ro.product.brand ro.product.model " +
      "ro.product.device ro.board.platform ro.hardware " +
      "ro.build.version.release ro.build.version.sdk; do " +
      'echo "PROP|$p=$(getprop $p 2>/dev/null)"; done; ' +
      'echo "UID|$(id -u 2>/dev/null)"; ' +
      'echo "SU|$(command -v su 2>/dev/null)"; exit 0';
    const pathList = CHARGING_METHODS.map((m) => escapeArg(m.path)).join(" ");
    const nodeCmd =
      `for p in ${pathList}; do if [ -e "$p" ]; then ` +
      'v=$(cat "$p" 2>/dev/null); w=0; [ -w "$p" ] && w=1; ' +
      'echo "NODE|$p|$w|$v"; fi; done; exit 0';
    const xmCmd =
      'D=/sys/class/xm_power/charger/charge_interface; ' +
      'if [ -d "$D" ]; then for f in "$D"/*; do [ -f "$f" ] || continue; ' +
      'n=${f##*/}; v=$(cat "$f" 2>/dev/null); w=0; [ -w "$f" ] && w=1; ' +
      'echo "XM|$n|$w|$v"; done; fi; exit 0';
    const [devOut, nodeOut, xmOut] = await Promise.all([
      spawnText(s.adb, [propCmd]),
      spawnText(s.adb, [nodeCmd]),
      spawnText(s.adb, [xmCmd]),
    ]);
    const device = parseChargingDeviceProps(devOut);
    const candidates = parseChargingNodes(nodeOut);
    return {
      device,
      candidates,
      selected: pickChargingNode(device, candidates),
      xmPowerNodes: parseChargingXmNodes(xmOut),
    };
  }

  /**
   * Write one charging switch and return the value read back.
   *
   * The path is validated against the curated list's /sys or /proc
   * prefixes so callers cannot turn this into an arbitrary file write.
   * Permission errors are thrown as normal command failures for the
   * dialog to display.
   */
  async writeChargingNode(node: ChargingNode, enable: boolean): Promise<string> {
    const s = this.requireSession();
    if (!/^\/(sys|proc)\//.test(node.path)) {
      throw new Error(`Refusing to write non-sysfs charging path: ${node.path}`);
    }
    const value = chargingNodeWriteValue(node, enable, node.value);
    const out = await spawnText(s.adb, [
      `echo ${escapeArg(value)} > ${escapeArg(node.path)} && cat ${escapeArg(node.path)}`,
    ]);
    return out.trim();
  }

  /**
   * Read the current power draw from a source found by
   * {@link probePowerSource}.
   *
   * Only the files that source needs are read, so this is one small
   * command per poll.
   *
   * The counter-based methods (`energy_now`, `charge_counter`, the
   * powercap energy counters) publish a running total rather than a
   * figure, so they are differenced against the previous reading: the
   * first reading after the probe has nothing to compare with and
   * returns null.
   */
  async readPower(source: PowerSource): Promise<PowerSample | null> {
    if (source.method === "powercap") {
      return this.readPowercap(source);
    }
    const s = this.requireSession();
    // The supply name comes from the device's own directory listing, but
    // it ends up in a shell command — keep it to safe characters.
    const supply = source.supply.replace(/[^A-Za-z0-9_-]/g, "");
    if (!supply) return null;

    const fields: string[] =
      source.method === "power_now" || source.method === "power_avg"
        ? [source.field ?? "power_now", "voltage_now", "status", "capacity"]
        : source.method === "energy_now"
          ? [source.field ?? "energy_now", "voltage_now", "status", "capacity"]
          : source.method === "charge_counter"
            ? ["charge_counter", "voltage_now", "status", "capacity"]
            : [
                source.currentField ?? "current_now",
                source.voltageField ?? "voltage_now",
                "status",
                "capacity",
              ];
    const base = `/sys/class/power_supply/${supply}`;
    const cmd =
      `for f in ${fields.join(" ")}; do ` +
      `v=$(cat ${base}/$f 2>/dev/null); ` +
      'if [ -n "$v" ]; then echo "$f=$v"; fi; done; exit 0';

    const out = await spawnText(s.adb, [cmd]);
    const rec: Record<string, string> = {};
    for (const raw of out.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      const eq = line.indexOf("=");
      if (eq < 0) continue;
      rec[line.slice(0, eq).trim().toLowerCase()] = line.slice(eq + 1).trim();
    }

    const status = rec.status ?? null;
    const capacityRaw = num(rec.capacity);
    const capacity =
      capacityRaw !== null && capacityRaw >= 0 && capacityRaw <= 100
        ? capacityRaw
        : null;
    const voltage = num(rec.voltage_now);
    const voltageMv = voltage === null ? null : voltage / 1000;

    if (source.method === "power_now" || source.method === "power_avg") {
      const power = num(rec[source.field ?? "power_now"]);
      if (power === null) return null;
      return {
        // power_now is in microwatts.
        milliwatts: power / 1000,
        currentMa: null,
        voltageMv,
        status,
        capacity,
      };
    }

    if (source.method === "current_x_voltage") {
      const current = num(rec[source.currentField ?? "current_now"]);
      const volt = num(rec[source.voltageField ?? "voltage_now"]);
      if (current === null || volt === null) return null;
      return {
        // current_now is in microamps, voltage_now in microvolts, so
        // I × V is picojoules per second: milliwatts = I × V / 1e9.
        milliwatts: (Math.abs(current) * volt) / 1e9,
        currentMa: current / 1000,
        voltageMv: volt / 1000,
        status,
        capacity,
      };
    }

    if (source.method === "energy_now") {
      const energy = num(rec[source.field ?? "energy_now"]);
      if (energy === null) return null;
      // µWh per second is 3.6 mW.
      const rate = this.rateFromCounters(
        `energy:${supply}:${source.field ?? "energy_now"}`,
        [energy],
        [null],
        (d, dt) => (Math.abs(d[0]) / dt) * 3.6,
      );
      if (!rate) return null;
      return {
        milliwatts: rate.milliwatts,
        currentMa: null,
        voltageMv,
        status,
        capacity,
      };
    }

    // charge_counter: µAh, so µAh per second is µA.
    const charge = num(rec.charge_counter);
    if (charge === null || voltage === null) return null;
    const rate = this.rateFromCounters(
      `charge:${supply}`,
      [charge],
      [null],
      (d, dt) => (Math.abs(d[0]) / dt) * (voltage / 1e9),
    );
    if (!rate) return null;
    return {
      milliwatts: rate.milliwatts,
      // The charge that went through the battery, turned into a current.
      currentMa: rate.deltas[0] / 1000 / rate.dtSec,
      voltageMv,
      status,
      capacity,
    };
  }

  /**
   * Read the kernel's powercap zones.
   *
   * A zone publishes either an instantaneous `power_uw` or a running
   * `energy_uj` counter (or both). The instantaneous one is used as it
   * is; the counter is differenced against the previous reading.
   */
  private async readPowercap(source: PowerSource): Promise<PowerSample | null> {
    const s = this.requireSession();
    const zones = source.zones ?? [];
    if (!zones.length) return null;
    const cmd =
      `for p in ${zones.map((z) => `"${z.path}"`).join(" ")}; do ` +
      'echo "$p E=$(cat $p/energy_uj 2>/dev/null) ' +
      'P=$(cat $p/power_uw 2>/dev/null)"; ' +
      "done; exit 0";
    const out = await spawnText(s.adb, [cmd]);

    const energies: number[] = [];
    const powers: number[] = [];
    const wraps: (number | null)[] = [];
    for (const raw of out.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      const parts = line.split(/\s+/);
      if (parts.length < 2) continue;
      const zone = zones.find((z) => z.path === parts[0]);
      if (!zone) continue;
      const energy = num(parts[1]?.replace(/^E=/, ""));
      const power = num(parts[2]?.replace(/^P=/, ""));
      energies.push(energy ?? 0);
      powers.push(power ?? 0);
      wraps.push(zone.maxEnergyRangeUj);
    }
    if (!energies.length) return null;

    // Instantaneous power figures first: no differencing needed.
    if (powers.some((p) => p > 0)) {
      const total = powers.reduce((a, b) => a + b, 0);
      if (total > 0) {
        return {
          // power_uw is in microwatts.
          milliwatts: total / 1000,
          currentMa: null,
          voltageMv: null,
          status: null,
          capacity: null,
        };
      }
    }

    // Otherwise the energy counters have to be differenced.
    const rate = this.rateFromCounters(
      `powercap:${zones.map((z) => z.path).join(",")}`,
      energies,
      wraps,
      (d, dt) => (d.reduce((a, b) => a + b, 0) / dt) / 1000,
    );
    if (!rate) return null;
    return {
      milliwatts: rate.milliwatts,
      currentMa: null,
      voltageMv: null,
      status: null,
      capacity: null,
    };
  }

  /**
   * Difference a counter (or a set of counters) against the previous
   * reading and turn it into a power figure.
   *
   * Returns null on the first reading — there is nothing to compare
   * with yet — and when the result is not a sane power value, which is
   * what a driver that reset its counter looks like.
   */
  private rateFromCounters(
    key: string,
    counters: number[],
    wraps: (number | null)[],
    toMilliwatts: (deltas: number[], dtSec: number) => number,
  ): { milliwatts: number; deltas: number[]; dtSec: number } | null {
    const now = Date.now();
    const prev = this.powerPrev;
    this.powerPrev = { key, values: counters, at: now };
    if (!prev || prev.key !== key || prev.values.length !== counters.length) {
      return null;
    }
    const dt = (now - prev.at) / 1000;
    if (dt <= 0) return null;
    const deltas = counters.map((c, i) => {
      let d = c - prev.values[i];
      const wrap = wraps[i];
      // The energy counters are 32-bit and wrap around.
      if (d < 0 && wrap) d += wrap;
      return d;
    });
    const milliwatts = toMilliwatts(deltas, dt);
    if (!Number.isFinite(milliwatts) || milliwatts < 0 || milliwatts > 100_000) {
      return null;
    }
    return { milliwatts, deltas, dtSec: dt };
  }

  async getMemoryInfo(): Promise<MemoryInfo> {
    const s = this.requireSession();
    const out = await spawnText(s.adb, ["cat", "/proc/meminfo"]);
    return parseMeminfo(out);
  }

  /**
   * Snapshot of every running process. Uses toybox `ps` on Android.
   *
   *   ps -A -o PID,USER,NAME,%CPU,%MEM,RSS
   *
   * - `-A`        → all processes (not just current session)
   * - `-o …`      → explicit columns, no truncation surprises
   * - `RSS` is in KB (resident set size)
   * - `%CPU` is normalized across all cores on toybox 1.28+; on older
   *   versions it can exceed 100 for multi-threaded processes — we just
   *   show whatever the device reports.
   *
   * The `name` column (P.NAME = process/cmdline) is the field we use to
   * match against installed apps. On Android, processes are typically
   * named after their main package (e.g. `com.android.chrome`).
   */
  async getProcessList(): Promise<ProcessInfo[]> {
    const s = this.requireSession();
    let out: string;
    try {
      out = await spawnText(s.adb, [
        "ps",
        "-A",
        "-o",
        "PID,USER,NAME,%CPU,%MEM,RSS",
      ]);
    } catch {
      // Older toybox may not support the RSS column. Fall back to the
      // smaller set so we still get *something* usable.
      out = await spawnText(s.adb, [
        "ps",
        "-A",
        "-o",
        "PID,USER,NAME,%CPU,%MEM",
      ]);
      return parseProcessList(out, false);
    }
    return parseProcessList(out, true);
  }

  /**
   * Grant or revoke a runtime permission. Only works for permissions
   * classified as "runtime" or "dangerous" by the OS (Android 6+).
   * Returns true on success, false if the device refused (e.g. trying
   * to revoke a permission the app declared as "install-time only").
   */
  async setPermission(
    packageName: string,
    permission: string,
    grant: boolean,
  ): Promise<boolean> {
    const s = this.requireSession();
    const verb = grant ? "grant" : "revoke";
    try {
      const out = await spawnText(s.adb, [
        "pm",
        verb,
        packageName,
        permission,
      ]);
      // `pm grant` is silent on success; `pm revoke` prints nothing or
      // an error. Treat absence of error keywords as success.
      return !/error|exception|unknown|not granted/i.test(out);
    } catch {
      return false;
    }
  }

  /** Uninstall an app by package name. Returns true on success. */
  async uninstallPackage(packageName: string): Promise<boolean> {
    const s = this.requireSession();
    const out = await spawnText(s.adb, ["pm", "uninstall", packageName]);
    return /Success/i.test(out);
  }

  /**
   * Remove a package for ONE user only, leaving the system image intact.
   *
   * This is the operation the debloat tool needs, and it is the reason
   * that tool can exist at all: `pm uninstall <pkg>` on a package that
   * lives in /system fails with DELETE_FAILED_INTERNAL_ERROR unless the
   * device is rooted, because the APK is on a read-only partition.
   *
   * `pm uninstall --user 0 <pkg>` tells the package manager to
   * uninstall the app *for user 0* and keep the read-only copy. The app
   * disappears from the launcher and stops running; the APK stays in
   * /system, so the removal is fully reversible with
   * {@link restorePackageForUser} and it is undone by a factory reset.
   *
   * Returns the raw `pm` output so the UI can show the actual error
   * ("Failure [DELETE_FAILED_INTERNAL_ERROR]") instead of a bare false.
   */
  async uninstallPackageForUser(
    packageName: string,
    userId = 0,
  ): Promise<{ ok: boolean; output: string }> {
    const s = this.requireSession();
    try {
      const out = await spawnText(s.adb, [
        "pm",
        "uninstall",
        "--user",
        String(userId),
        packageName,
      ]);
      return { ok: /Success/i.test(out), output: out.trim() };
    } catch (e) {
      return { ok: false, output: e instanceof Error ? e.message : String(e) };
    }
  }

  /**
   * Disable a package for one user instead of removing it.
   *
   * `pm disable-user --user 0 <pkg>` hides the app and stops it from
   * running, but keeps the APK installed. It is the *safest* way to deal
   * with bloatware: the app comes back with `pm enable`, and a system
   * update that replaces the APK re-enables nothing on its own — the
   * disabled state is stored per user and survives the update.
   */
  async disablePackageForUser(
    packageName: string,
    userId = 0,
  ): Promise<{ ok: boolean; output: string }> {
    const s = this.requireSession();
    try {
      const out = await spawnText(s.adb, [
        "pm",
        "disable-user",
        "--user",
        String(userId),
        packageName,
      ]);
      return {
        ok: !/error|failure/i.test(out) && /Success|disabled/i.test(out),
        output: out.trim(),
      };
    } catch (e) {
      return { ok: false, output: e instanceof Error ? e.message : String(e) };
    }
  }

  /** Re-enable a package that was disabled with `pm disable-user`. */
  async enablePackage(packageName: string): Promise<{ ok: boolean; output: string }> {
    const s = this.requireSession();
    try {
      const out = await spawnText(s.adb, ["pm", "enable", packageName]);
      return { ok: !/error|failure/i.test(out), output: out.trim() };
    } catch (e) {
      return { ok: false, output: e instanceof Error ? e.message : String(e) };
    }
  }

  /**
   * Re-install a package that was removed with `--user 0`.
   *
   * `cmd package install-existing <pkg>` re-registers the system copy
   * for the current user. The APK was never deleted, so this restores
   * the app exactly as it was.
   */
  async restorePackageForUser(
    packageName: string,
    userId = 0,
  ): Promise<{ ok: boolean; output: string }> {
    const s = this.requireSession();
    try {
      const out = await spawnText(s.adb, [
        "cmd",
        "package",
        "install-existing",
        "--user",
        String(userId),
        packageName,
      ]);
      return { ok: !/error|failure|Exception/i.test(out), output: out.trim() };
    } catch (e) {
      return { ok: false, output: e instanceof Error ? e.message : String(e) };
    }
  }

  /**
   * Resolve the main launch activity for a package and launch it. Returns the
   * Activity Manager output (typically "Starting: Intent { ... }").
   */
  async launchPackage(packageName: string): Promise<string> {
    const s = this.requireSession();
    // `cmd package resolve-activity --brief <pkg>` prints the activity name on
    // the last line (e.g. "com.example/.MainActivity"). Using -c android.intent
    // .category.LAUNCHER restricts to launcher activities.
    const resolved = await spawnText(s.adb, [
      "cmd",
      "package",
      "resolve-activity",
      "--brief",
      packageName,
    ]);
    const activity = resolved.trim().split("\n").pop()?.trim() ?? "";
    if (!activity || !activity.includes("/")) {
      throw new Error(
        `Couldn't resolve launch activity for ${packageName}. Resolved: "${activity}"`,
      );
    }
    return spawnText(s.adb, ["am", "start", "-n", activity]);
  }

  /**
   * Launch a specific activity of a package via `am start -n <pkg>/<class>`.
   * Used by the App Manager's component list to deep-link straight to a
   * specific sub-activity (e.g. Settings → ConfigureNotificationSettingsActivity)
   * instead of always opening the app's launcher entry point.
   *
   * `className` may be fully qualified ("com.foo/.Bar") or relative to
   * the package ("com.foo/.Bar" or ".Bar" relative to the pkg). We pass
   * it through verbatim — `am start` handles both forms.
   */
  async launchActivity(packageName: string, className: string): Promise<string> {
    const s = this.requireSession();
    // `am start -n` wants `componentName` in `<pkg>/<class>` form. The
    // dumpsys output is already in this format ("com.foo/.Bar"), so a
    // straight pass-through is correct. If a caller ever passed just a
    // class (".Bar"), we'd need to prepend the package — that's a future
    // case, not this one.
    return spawnText(s.adb, [
      "am",
      "start",
      "-n",
      `${packageName}/${className}`,
    ]);
  }

  /**
   * Start a `logcat` process. Caller is responsible for consuming the stream
   * and killing the process. Used by the Logcat panel — it spawns, pipes
   * stdout into the UI, and kills on unmount.
   *
   * Returns the process (with `stdout` as a `ReadableStream<Uint8Array>` and
   * a `kill()` method). The caller can `for await` over `process.stdout` after
   * adapting it to an async iterable, or pipe it through a `TextDecoderStream`.
   */
  async startLogcat(args: string[] = []): Promise<{
    kill(): void;
    stdout: ReadableStream<Uint8Array>;
  }> {
    const s = this.requireSession();
    // Shell V2 protocol gives us separate stdout/stderr and an exit code,
    // which is what logcat needs (otherwise a long-running process would
    // never finish and we'd hang waiting for it).
    const shell = s.adb.subprocess.shellProtocol;
    if (!shell || !shell.isSupported) {
      throw new Error("Device doesn't support Shell V2 protocol");
    }
    const proc = await shell.spawn(["logcat", ...args]);
    return {
      kill: () => {
        try {
          void proc.kill();
        } catch {
          // ignore
        }
      },
      stdout: proc.stdout as ReadableStream<Uint8Array>,
    };
  }

  /**
   * Start a `screenrecord` process that streams H.264 (annex-B) to stdout.
   *
   * `width` / `height` are the encoded frame dimensions (must be even;
   * `screenrecord` will reject odd sizes). `bitRate` is in bits per
   * second; the device clamps to a sane minimum (~200 kbps) and maximum
   * (~device-dependent; usually 20 Mbps) regardless of what we pass.
   *
   * `timeLimitSec` is the hard cap `screenrecord` will record before
   * stopping itself; the maximum value the device accepts is 180 (3 min).
   * We default to 180 and let the panel restart the process as needed.
   *
   * Caller is responsible for consuming the stdout stream (the H.264
   * byte stream is appended bit-exact, with no container), and for
   * calling kill() when shutting down. Returns the same shape as
   * startLogcat for symmetry.
   */
  async startScreenrecord(opts: {
    width: number;
    height: number;
    bitRate: number;
    timeLimitSec?: number;
  }): Promise<{ kill(): void; stdout: ReadableStream<Uint8Array> }> {
    const s = this.requireSession();
    const shell = s.adb.subprocess.shellProtocol;
    if (!shell || !shell.isSupported) {
      throw new Error("Device doesn't support Shell V2 protocol");
    }
    // Round to even; screenrecord refuses odd dimensions.
    const w = opts.width & ~1;
    const h = opts.height & ~1;
    const timeLimit = Math.min(180, Math.max(1, opts.timeLimitSec ?? 180));
    const proc = await shell.spawn([
      "screenrecord",
      "--output-format=h264",
      "--size", `${w}x${h}`,
      "--bit-rate", String(Math.max(200_000, opts.bitRate | 0)),
      "--time-limit", String(timeLimit),
      "-",  // "-" means "write to stdout"
    ]);
    return {
      kill: () => {
        try {
          void proc.kill();
        } catch {
          /* ignore */
        }
      },
      stdout: proc.stdout as ReadableStream<Uint8Array>,
    };
  }

  /**
   * Read the device's current screen size via `wm size`. Returns null if
   * `wm` isn't available (very old Androids) or the call fails.
   *
   * `wm size` reports the natural display size in pixels regardless of
   * orientation. We use this to map pointer events from the screencast
   * panel's normalized coordinates to device-pixel coordinates.
   */
  async getScreenSize(): Promise<{ width: number; height: number } | null> {
    const s = this.requireSession();
    try {
      const out = await spawnText(s.adb, ["wm", "size"]);
      // Output looks like:
      //   Physical size: 1080x2400
      //   Override size: 1080x2400  (only if user has set one)
      const match = /Physical size:\s*(\d+)x(\d+)/.exec(out);
      if (!match) return null;
      return { width: Number(match[1]), height: Number(match[2]) };
    } catch {
      return null;
    }
  }

  /**
   * Issue a `input` command on the device. Used by the Screencast panel
   * to forward pointer events from the canvas to the device.
   *
   * `input` is the Android shell command that synthesizes events on
   * `/dev/input/event*`. It supports `tap`, `swipe`, `keyevent`, and
   * a few others — we only use the four we need.
   *
   * Errors are swallowed; pointer events are best-effort and the user
   * can always re-tap.
   */
  async injectInput(
    cmd:
      | { kind: "tap"; x: number; y: number }
      | { kind: "swipe"; x1: number; y1: number; x2: number; y2: number; durationMs: number }
      | { kind: "keyevent"; code: number }
  ): Promise<void> {
    // Implementation lives in lib/screencast/pipeline.ts — panels
    // import that module directly because they receive an
    // `AdbSession` (the ya-webadb wrapper) not an `AdbClient`. This
    // re-export keeps the public API discoverable from adb-client.
    const { injectInput: impl } = await import("@/lib/screencast/pipeline");
    return impl(this.requireSession(), cmd);
  }

  /**
   * Clear the on-device logcat ring buffer (`logcat -c`). Non-fatal if the
   * device refuses — older Androids without root may reject this.
   */
  async clearLogcatBuffer(): Promise<void> {
    const s = this.requireSession();
    try {
      await spawnText(s.adb, ["logcat", "-c"]);
    } catch (e) {
      // Surface a friendlier message but don't throw — the UI still works.
      throw new Error(
        `Couldn't clear logcat buffer: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  /**
   * Dump recent logcat history (one-shot). Wraps `logcat -d` — exits when
   * done. Returns the raw stdout text. The caller is expected to parse and
   * feed it into the panel's line buffer.
   *
   * Useful when the user wants to load a chunk of history without starting
   * a live stream. Common flags:
   *   -d           dump and exit (no follow)
   *   -t <N>       only print the last N lines (most recent first)
   *   -T <N>       only print the last N lines (most recent first; unlike
   *                -t it counts elapsed-time/log-time boundaries too)
   *   -s <spec>    tag filter, e.g. "MyTag:V *:E"
   */
  async dumpLogcat(args: string[]): Promise<string> {
    const s = this.requireSession();
    const shell = s.adb.subprocess.shellProtocol;
    if (!shell || !shell.isSupported) {
      throw new Error("Device doesn't support Shell V2 protocol");
    }
    const proc = await shell.spawn(["logcat", "-d", ...args]);
    const stream = proc.stdout as unknown as ReadableStream<Uint8Array>;
    const reader = stream.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: false });
    let out = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        out += decoder.decode(value, { stream: true });
      }
      out += decoder.decode();
    } finally {
      reader.releaseLock();
      try { void proc.kill(); } catch { /* ignore */ }
    }
    return out;
  }

  /**
   * Start an interactive PTY (pseudo-terminal) shell. The returned object
   * exposes a `WritableStream` (`input`) for bytes the terminal sends and a
   * `ReadableStream` (`output`) for bytes the device sends back — the
   * standard xterm.js pipe contract.
   *
   * Requires Shell V2 protocol (the only one that exposes a true PTY with
   * window-resize support). The shell is started as `sh -i` (interactive).
   * The returned `resize(rows, cols)` lets the terminal notify the device
   * when the viewport changes.
   *
   * `kill()` tears down both streams. The caller is expected to pipe
   * `output` into xterm.js and write `xterm.onData` bytes into `input`.
   */
  async startShellPty(args: string[] = ["sh"]): Promise<{
    input: WritableStream<Uint8Array>;
    output: ReadableStream<Uint8Array>;
    resize(rows: number, cols: number): Promise<void>;
    sigint(): Promise<void>;
    kill(): void;
  }> {
    const s = this.requireSession();
    const shell = s.adb.subprocess.shellProtocol;
    if (!shell || !shell.isSupported) {
      throw new Error(
        "Interactive shell requires Shell V2 protocol — not supported on this device",
      );
    }
    // `pty()` opens the ADB shell service in PTY mode: the device allocates
    // a real pty with line discipline, so things like Ctrl+C (SIGINT),
    // arrow-key editing in `readline`, and `vim` actually work. Plain
    // `shellProtocol.spawn(["sh"])` runs in cooked mode and skips the
    // line discipline, which makes it unusable as a terminal.
    const pty = await shell.pty({ command: args, terminalType: "xterm-256color" });
    // Cast stream-extra WritableStream to a standard WritableStream so
    // xterm.js can write directly into it. The runtime contract is the
    // standard WHATWG streams one.
    const input = pty.input as unknown as WritableStream<Uint8Array>;
    const output = pty.output as unknown as ReadableStream<Uint8Array>;
    return {
      input,
      output,
      resize: (rows, cols) => pty.resize(rows, cols),
      sigint: () => pty.sigint(),
      kill: () => {
        try {
          void pty.kill();
        } catch {
          // ignore — may already be dead
        }
      },
    };
  }

  // ─── Device file ops used by the Terminal sidebar ──────────────────────
  //
  // We push user-uploaded scripts/binaries to `/data/local/tmp/webadb/`
  // because:
  //   - `/data/local/tmp/` is writable by the adb shell user without root
  //   - it's a real ext4 mount, so `chmod +x` bits stick (they wouldn't
  //     on /sdcard, which is emulated F2FS/FAT)
  //   - the tmp dir is auto-cleared on reboot, which is desirable for
  //     ephemeral tooling

  /**
   * Push raw bytes to a device path via the sync service. Throws if the
   * device rejects the write (e.g. read-only mount, permission denied,
   * no space left). Returns the bytes written so callers can sanity-check.
   */
  async pushBytes(remotePath: string, data: Uint8Array): Promise<number> {
    const s = this.requireSession();
    // sync.write takes a ReadableStream<MaybeConsumable<Uint8Array>>; the
    // standard ReadableStream<Uint8Array> we build is structurally
    // compatible at runtime but TypeScript can't unify the generic param
    // because MaybeConsumable adds a Symbol.asyncIterator override.
    // The same cast pattern is used by TextEditorApp and FileManagerPanel.
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(data);
        controller.close();
      },
    });
    await s.adb.sync.write({
      filename: remotePath,
      file: stream as unknown as Parameters<typeof s.adb.sync.write>[0]["file"],
    });
    return data.byteLength;
  }

  /**
   * Push a browser File to a device path without ever holding it in
   * memory.
   *
   * The File is read in slices and streamed into the sync service, so
   * the memory use stays flat however big the file is — a 1 GB upload
   * costs the same as a 1 MB one. (Reading the whole file into an
   * ArrayBuffer first, which is what this replaced, needs the file's
   * size in RAM *twice* and fails outright on a big file.)
   *
   * `onProgress` is called with the bytes sent so far. Aborting through
   * `signal` stops the transfer early; the device is then left with a
   * truncated file, so the caller should delete it.
   *
   * Returns the number of bytes the device accepted.
   */
  async pushFile(
    remotePath: string,
    file: File,
    options: {
      onProgress?: (sent: number, total: number) => void;
      signal?: AbortSignal;
    } = {},
  ): Promise<number> {
    return pushFileToDevice(
      this.requireSession().adb,
      remotePath,
      file,
      options,
    );
  }

  /**
   * Read raw bytes from a device path. Throws if the file doesn't exist
   * or the caller lacks read permission. Used for "Download" actions in
   * the sidebar — pulls the on-device copy back to the browser as a Blob.
   *
   * Note: sync.read is a streaming API that may yield multiple chunks
   * for files larger than the chunk size. We concatenate them all into
   * one Uint8Array so callers can treat the result as a single buffer.
   */
  async pullBytes(
    remotePath: string,
    options: {
      allowEmpty?: boolean;
      /** Called once per sync chunk; useful for big APK pulls. */
      onProgress?: (received: number) => void;
    } = {},
  ): Promise<Uint8Array> {
    const s = this.requireSession();
    // sync.read is typed as the stream-extra ReadableStream, but at
    // runtime it's the standard WHATWG ReadableStream<Uint8Array>, which
    // is what `getReader()` + `read()` return. We cast through `unknown`
    // to bridge the two declarations without paying for a manual copy.
    const stream = s.adb.sync.read(remotePath) as unknown as ReadableStream<Uint8Array>;
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        total += value.byteLength;
        if (options.onProgress) options.onProgress(total);
      }
    } finally {
      reader.releaseLock();
    }
    if (total === 0 && !options.allowEmpty) {
      throw new Error(`Empty file: ${remotePath}`);
    }
    const out = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) {
      out.set(c, off);
      off += c.byteLength;
    }
    return out;
  }

  /**
   * `rm -f` a path. Non-zero exit is swallowed (matches -f semantics) so
   * callers don't have to wrap try/catch for cleanup paths.
   *
   * The path is shell-quoted — an unquoted path containing a space would
   * be split into two words and `rm` would target the wrong thing.
   */
  async shellRm(remotePath: string): Promise<void> {
    const s = this.requireSession();
    try {
      await spawnText(s.adb, ["rm", "-f", escapeArg(remotePath)]);
    } catch {
      // rm -f exits non-zero if the file doesn't exist; that's fine.
    }
  }

  /**
   * Delete a file or directory on the device, and throw if the device
   * refuses (read-only mount, permission denied, …).
   *
   * See `shellRemovePath` for the quoting details.
   */
  async shellRemove(
    remotePath: string,
    opts?: { recursive?: boolean },
  ): Promise<void> {
    const s = this.requireSession();
    await shellRemovePath(s.adb, remotePath, opts);
  }

  /**
   * `chmod <mode> <path>`. We only ever use this to set +x after upload.
   */
  async shellChmod(remotePath: string, mode: string): Promise<void> {
    const s = this.requireSession();
    await spawnText(s.adb, ["chmod", mode, escapeArg(remotePath)]);
  }

  /**
   * Run a shell command on the device and return its stdout.
   *
   * This is the general escape hatch: the tool needs a few commands that
   * have no dedicated helper — `dumpsys iphonesubinfo` for the IMEI, and
   * `content insert` with a full argument list for writing a message
   * back.
   *
   * The arguments are **shell-quoted**, and that is the whole point of
   * this method.
   *
   * The ADB shell protocol sends the command as one line for the
   * device's shell to parse: the library joins the arguments with
   * spaces and escapes nothing, on the grounds that the command is a
   * shell command line and may want expansions. So an argument that
   * is passed unquoted is split at its own spaces by the phone's
   * shell.
   *
   * That breaks two things, and both of them were broken here:
   *
   *   - `sh -c` with a script. The script is split at its spaces and
   *     newlines, so `sh` runs the first word and nothing else. A
   *     multi-line script — which is what the frequency lab's
   *     discovery command is — fails with a syntax error.
   *   - a value with a space in it. `setprop ro.serialno "a b"` would
   *     arrive as three arguments.
   *
   * Quoting each argument fixes both: the phone's shell strips the
   * quotes before it runs anything, so a quoted script is one
   * argument to `sh -c` and a quoted value is one value.
   */
  async shellExec(args: readonly string[]): Promise<string> {
    const s = this.requireSession();
    return spawnText(s.adb, args.map(escapeArg));
  }

  /**
   * Is this shell running as root?
   *
   * `id -u` answers `0` for root and `2000` for the ordinary shell
   * user. Under root mode the whole session goes through `su`, so the
   * same command answers the question for whichever shell is in use.
   */
  async isRootShell(): Promise<boolean> {
    try {
      const out = await this.shellExec(["id", "-u"]);
      return out.trim() === "0";
    } catch {
      return false;
    }
  }

  /**
   * Is a command available on the device?
   *
   * `command -v` is the portable way to ask: it is a shell builtin, so
   * it works on every Android shell and in busybox.
   */
  async hasCommand(name: string): Promise<boolean> {
    try {
      const out = await this.shellExec(["sh", "-c", `command -v ${name} 2>/dev/null`]);
      return out.trim().length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Run `content query --uri <uri>` and return the raw stdout.
   *
   * The platform grants the *shell* user `READ_SMS`, `READ_CALL_LOG` and
   * `READ_CONTACTS` outright (AOSP `packages/Shell/AndroidManifest.xml`),
   * so these providers are readable without root. The output is parsed by
   * `lib/tools/export.ts`, which knows the column layout.
   */
  async contentQuery(uri: string, extraArgs: string[] = []): Promise<string> {
    const s = this.requireSession();
    const args = ["content", "query", "--uri", uri, ...extraArgs];
    try {
      return await spawnText(s.adb, args);
    } catch (error) {
      // `content query` exits non-zero when a provider refuses. The
      // message it prints is the useful part, so keep it.
      throw new Error(
        `content query failed for ${uri}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Insert a row with `content insert --uri <uri> --bind …`.
   *
   * This is the write side of the message tool: putting exported SMS
   * back onto the phone. The shell user holds `WRITE_SMS`, so this works
   * without root.
   */
  async contentInsert(uri: string, bindArgs: string[]): Promise<string> {
    const s = this.requireSession();
    const args = ["content", "insert", "--uri", uri, ...bindArgs];
    return spawnText(s.adb, args);
  }

  /**
   * Read a file from the device as bytes.
   *
   * In root mode the sync service is replaced by one that streams
   * through `su -c "cat …"`, so this reaches `/data/data/…` as well.
   * That is the only way to read a WeChat database.
   */
  async readFileBytes(remotePath: string): Promise<Uint8Array> {
    return this.pullBytes(remotePath);
  }

  /**
   * Capture the current display as PNG bytes.
   *
   * Writing to a temporary file and pulling it over sync is much more
   * reliable than streaming a multi-megabyte `screencap -p` through the
   * shell protocol: on several devices the shell-v2 stdout stream never
   * signalled EOF, which left the Screenshot panel stuck on "Capturing…"
   * forever. Both steps carry a timeout so the UI can never hang.
   */
  /**
   * Physical display ids accepted by `screencap -d`.
   *
   * Modern Android (SurfaceFlinger) uses 64-bit physical display ids such
   * as 4630946869003672977; passing logical display id 0 fails with
   * "display 0 is not valid". `dumpsys SurfaceFlinger --display-id` lists
   * them with the HWC display number, so prefer HWC display 0 (the
   * built-in primary screen).
   */
  private async getScreencapDisplayIds(): Promise<string[]> {
    const s = this.requireSession();
    const collect = (out: string): { id: string; hwc: number }[] => {
      const found: { id: string; hwc: number }[] = [];
      for (const line of out.split("\n")) {
        const m =
          line.match(/Display\s+(0x[0-9a-f]+|\d+)\s*\(HWC display\s+(\d+)\)/i) ??
          line.match(/Display\s+(0x[0-9a-f]+|\d+)/i);
        if (!m) continue;
        const raw = m[1];
        const id = /^0x/i.test(raw) ? BigInt(raw).toString() : raw;
        if (found.some((f) => f.id === id)) continue;
        found.push({ id, hwc: m[2] !== undefined ? Number(m[2]) : 999 });
      }
      found.sort((a, b) => a.hwc - b.hwc);
      return found;
    };

    // Authoritative source: SurfaceFlinger's physical display list.
    try {
      const out = await withTimeout(
        spawnText(s.adb, ["dumpsys", "SurfaceFlinger", "--display-id"]),
        15000,
        "Display discovery timed out",
      );
      const ids = collect(out);
      if (ids.length) return ids.map((f) => f.id);
    } catch {
      // fall through to dumpsys display
    }

    // Fallback: `dumpsys display` exposes the same physical id as
    // uniqueId="local:<id>" on each DisplayDeviceInfo entry. Prefer the
    // built-in screen entry.
    try {
      const out = await withTimeout(
        spawnText(s.adb, ["dumpsys", "display"]),
        15000,
        "Display discovery timed out",
      );
      const builtIn: string[] = [];
      const others: string[] = [];
      for (const m of out.matchAll(/uniqueId="local:(\d+)"/g)) {
        const before = out.slice(Math.max(0, (m.index ?? 0) - 240), m.index);
        if (/DisplayDeviceInfo\{"Built-in Screen"/.test(before)) {
          if (!builtIn.includes(m[1])) builtIn.push(m[1]);
        } else if (!others.includes(m[1])) {
          others.push(m[1]);
        }
      }
      const ids = [...builtIn, ...others];
      if (ids.length) return ids;
    } catch {
      // ignore
    }
    return [];
  }

  async captureScreenshot(): Promise<Uint8Array> {
    const s = this.requireSession();
    const stamp = Date.now();
    const candidates = [
      `/data/local/tmp/webadb-shot-${stamp}.png`,
      `/sdcard/webadb-shot-${stamp}.png`,
    ];
    const displayIds = await this.getScreencapDisplayIds();
    const primaryDisplayId = displayIds[0];
    let lastError: unknown;
    for (const remotePath of candidates) {
      try {
        // Prefer the real physical display id; fall back to 0 and then to
        // the old syntax on ROMs whose screencap has no -d flag.
        const commands: readonly string[][] = [
          ...(primaryDisplayId
            ? [["screencap", "-d", primaryDisplayId, "-p", remotePath]]
            : [["screencap", "-d", "0", "-p", remotePath]]),
          ["screencap", "-p", remotePath],
        ];
        let lastCommandError: unknown;
        let captured = false;
        for (const args of commands) {
          try {
            await withTimeout(
              spawnText(s.adb, args),
              15000,
              "screencap timed out",
            );
            captured = true;
            break;
          } catch (e) {
            lastCommandError = e;
          }
        }
        if (!captured) throw lastCommandError;
        const bytes = await withTimeout(
          this.pullBytes(remotePath),
          20000,
          "Reading the screenshot timed out",
        );
        if (
          bytes.byteLength > 8 &&
          bytes[0] === 0x89 &&
          bytes[1] === 0x50 &&
          bytes[2] === 0x4e &&
          bytes[3] === 0x47
        ) {
          return bytes;
        }
        lastError = new Error("screencap did not produce a PNG image");
      } catch (e) {
        lastError = e;
      } finally {
        await withTimeout(this.shellRm(remotePath), 3000, "cleanup timed out").catch(
          () => {},
        );
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error(String(lastError ?? "screenshot failed"));
  }

  async listDirectory(remotePath: string): Promise<string[]> {
    const s = this.requireSession();
    let out: string;
    try {
      // `escapeArg` is the library's own quoting, the same one the other
      // shell helpers here use: a path with a space survives it.
      out = await spawnText(s.adb, ["ls", "-1", escapeArg(remotePath)]);
    } catch {
      return [];
    }
    return out
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  }

  /**
   * `test -e <path>` — returns true if the path exists, false otherwise.
   * We use this to verify a script/binary is still on the device after a
   * reconnect (the tmp dir survives USB reconnects — only a reboot
   * clears it).
   */
  async shellExists(remotePath: string): Promise<boolean> {
    const s = this.requireSession();
    try {
      const quoted = `'${remotePath.replace(/'/g, "'\\''")}'`;
      const out = await spawnText(s.adb, [
        "sh",
        "-c",
        escapeArg(`test -e ${quoted} && echo y || echo n`),
      ]);
      return out.trim() === "y";
    } catch {
      return false;
    }
  }

  /**
   * Ensure a directory exists (`mkdir -p`). Needed before the first push
   * because `/data/local/tmp/webadb/{scripts,bin}/` won't exist on a
   * fresh device.
   */
  async shellMkdirP(remotePath: string): Promise<void> {
    const s = this.requireSession();
    try {
      await spawnText(s.adb, ["mkdir", "-p", remotePath]);
    } catch {
      // mkdir -p is idempotent; only EACCES or ENOSPC matter and those
      // surface from spawnText itself. Swallowing here would mask real
      // failures, so we let exceptions propagate.
      throw new Error(`mkdir -p ${remotePath} failed`);
    }
  }

  private requireSession(): AdbSession {
    if (!this.session) {
      throw new Error("Not connected to a device");
    }
    return this.session;
  }

  private watchDisconnect(
    device: AdbDaemonWebUsbDevice,
    transport: { disconnected: Promise<void> },
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        navigator.usb.removeEventListener("disconnect", onUsbDisconnect);
        this.session = null;
      this.appIndexReady = null;
        this.setState({ kind: "disconnected" });
        resolve();
      };
      const onUsbDisconnect = (e: USBConnectionEvent) => {
        if (e.device === device.raw) finish();
      };
      navigator.usb.addEventListener("disconnect", onUsbDisconnect);
      transport.disconnected.then(finish, finish);
    });
  }

  private setState(next: ConnectionState): void {
    // A dropped session must not leave the next device wrapped in the
    // previous one's `su` services.
    if (next.kind === "disconnected" && this.rootTransport) {
      this.rootTransport.restore();
      this.rootTransport = null;
      this.rootMode = { active: false, via: null };
    }
    this.state = next;
    for (const fn of this.listeners) fn(next);
  }

  private setRootMode(next: { active: boolean; via: RootVia | null }): void {
    this.rootMode = next;
    // Same listener set as the connection state: anything that renders
    // the session's status also wants to know whether it is root.
    for (const fn of this.listeners) fn(this.state);
  }
}

let _instance: AdbClient | null = null;
export function getAdbClient(): AdbClient {
  if (!_instance) _instance = new AdbClient();
  return _instance;
}

export { AdbDefaultInterfaceFilter };
export type { AdbSession as AdbSessionType };

// ---------- Helpers ----------

export interface PackageInfo {
  /** e.g. "com.example.app" — last path component of the APK path. */
  packageName: string;
  /** Absolute path to the installed APK on the device. */
  apkPath: string;
}

/**
 * Parses `pm list packages -f` output. Each line looks like:
 *   package:/data/app/~~xyz==/com.example.app==/base.apk com.example.app
 * The first token is "package:" (with a leading "package:" prefix that some
 * Android versions include), then the path, then a space, then the package
 * name. We pull out the path and the package name; the package name is
 * duplicated in the path's basename in many builds, but the trailing token is
 * authoritative.
 */
function parsePackageList(text: string): PackageInfo[] {
  const out: PackageInfo[] = [];
  for (const line of text.split("\n")) {
    // `pm list packages -f` emits one entry per line:
    //   package:/path/to/base.apk=com.example.app
    // Older devices / Android versions omit the `package:` prefix, but
    // the `=` separator is universal. Split on `=` so we don't depend on
    // the prefix (or on whitespace, which never appears in this output
    // and is what the previous regex assumed — bug: every line failed to
    // match, so the app list came back empty).
    const idx = line.lastIndexOf("=");
    if (idx < 0) continue;
    const apkPath = line.slice(0, idx).replace(/^package:/, "").trim();
    const packageName = line.slice(idx + 1).trim();
    if (!apkPath || !packageName.includes(".")) continue; // sanity check
    out.push({ packageName, apkPath });
  }
  return out;
}

/**
 * Delete a file or directory on the device.
 *
 * Two details matter here:
 *   • The path is shell-quoted with `escapeArg()` (single quotes, with
 *     embedded quotes escaped as `'\''`) because the ADB shell services
 *     hand the command string to `/system/bin/sh -c` on the device. An
 *     unquoted path containing a space would be split into two words and
 *     `rm` would target the wrong thing — or delete nothing at all.
 *     This is the same quoting upstream ya-webadb uses in `Adb.rm()`.
 *   • A path that starts with `-` is prefixed with `./` so `rm` can't
 *     mistake it for an option. Android's `rm` is toybox on 6.0+, but
 *     the older toolbox `rm` has no `--` end-of-options marker, so we
 *     avoid relying on one.
 *
 * Directories need `recursive` (`rm -r`); without it `rm` fails with
 * "Is a directory".
 *
 * Throws when the device refuses (read-only mount, permission denied,
 * …) so the UI can report the failure instead of silently doing nothing.
 */
export async function shellRemovePath(
  adb: Adb,
  remotePath: string,
  opts?: { recursive?: boolean },
): Promise<void> {
  const target = remotePath.startsWith("-") ? `./${remotePath}` : remotePath;
  const args = ["rm", "-f"];
  if (opts?.recursive) args.push("-r");
  args.push(escapeArg(target));

  const shell = adb.subprocess.shellProtocol;
  if (shell && shell.isSupported) {
    // Shell V2 gives us a real exit code and separate stderr.
    const result = await shell.spawn(args).wait().toString();
    if (result.exitCode !== 0) {
      throw new Error(
        (result.stderr || result.stdout || `exit ${result.exitCode}`).trim(),
      );
    }
    return;
  }

  // Legacy fallback: the "none" protocol has no exit code, so the only
  // signal that `rm` failed is its own error message on the merged
  // output stream ("rm: cannot remove '...': Permission denied").
  const proc = await adb.subprocess.noneProtocol.spawn(args);
  const decoder = new TextDecoder();
  let text = "";
  const reader = proc.output.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  await proc.exited;
  const failure = text
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.startsWith("rm:"));
  if (failure) throw new Error(failure);
}

/**
 * Move a file or directory into another directory on the device.
 *
 * The same shell rules as `rm` apply, for the same reasons:
 *   • The source and the destination are quoted with `escapeArg()` and
 *     handed over as two separate arguments — never as one hand-built
 *     command string — so a path with a space survives.
 *   • A path that starts with `-` is prefixed with `./` so `mv` can't
 *     mistake it for an option.
 *   • Shell V2 gives a real exit code and separate stderr; the legacy
 *     protocol has no exit code, so its failure signal is the tool's own
 *     error line ("mv: can't rename …") on the merged output.
 *
 * The destination is a *directory*: `mv src dest` moves `src` into
 * `dest`, which is what a drop onto a folder means. The caller has
 * already checked that the destination exists and that it does not
 * already hold an entry of the same name — `mv` would silently
 * overwrite it otherwise.
 */
export async function shellMovePath(
  adb: Adb,
  sourcePath: string,
  destDir: string,
): Promise<void> {
  const src = sourcePath.startsWith("-") ? `./${sourcePath}` : sourcePath;
  const dest = destDir.startsWith("-") ? `./${destDir}` : destDir;
  await runShell(adb, ["mv", escapeArg(src), escapeArg(dest)]);
}

/**
 * Run a command that is expected to succeed, throwing the device's own
 * message when it does not.
 *
 * `spawnText` throws `Command failed (exit 1): mkdir -p '…'` followed by
 * the stderr — accurate, but the useful half is the second line. The UI
 * shows this string to a person, so it gets only the device's words
 * ("Read-only file system"), the same way `shellRemovePath` does.
 */
async function runShell(adb: Adb, args: readonly string[]): Promise<void> {
  const shell = adb.subprocess.shellProtocol;
  if (shell && shell.isSupported) {
    // Shell V2 gives us a real exit code and separate stderr.
    const result = await shell.spawn(args).wait().toString();
    if (result.exitCode !== 0) {
      throw new Error(
        (result.stderr || result.stdout || `exit ${result.exitCode}`).trim(),
      );
    }
    return;
  }

  // Legacy fallback: the "none" protocol has no exit code, so the only
  // signal that the command failed is the tool's own error line on the
  // merged output stream ("mkdir: '…': Permission denied").
  const proc = await adb.subprocess.noneProtocol.spawn(args);
  const decoder = new TextDecoder();
  let text = "";
  const reader = proc.output.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  await proc.exited;
  const prefix = `${args[0]}:`;
  const failure = text
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.startsWith(prefix));
  if (failure) throw new Error(failure);
}

/**
 * Create a directory — and any missing parents — on the device.
 *
 * `mkdir -p` is idempotent, so re-creating an existing folder is not an
 * error. A *file* of that name is: the device answers "File exists",
 * which surfaces as a thrown error the UI can show.
 *
 * The path is quoted with `escapeArg()` for the same reason as
 * `shellRemovePath`: the ADB shell services hand the command string to
 * `/system/bin/sh -c`, where an unquoted space splits the path in two.
 */
export async function shellMkdirP(adb: Adb, remotePath: string): Promise<void> {
  const target = remotePath.startsWith("-") ? `./${remotePath}` : remotePath;
  await runShell(adb, ["mkdir", "-p", escapeArg(target)]);
}

/**
 * Create an empty file, or update an existing one's mtime.
 *
 * Callers check the name first, so in practice this only ever creates a
 * new, empty file — `touch` is used rather than a zero-length sync push
 * because a zero-byte write has to special-case an empty stream.
 */
export async function shellTouch(adb: Adb, remotePath: string): Promise<void> {
  const target = remotePath.startsWith("-") ? `./${remotePath}` : remotePath;
  await runShell(adb, ["touch", escapeArg(target)]);
}

/**
 * Run a short-lived command and collect its full stdout as text. Tries the
 * Shell V2 protocol first (so we get separate stderr and a real exit code),
 * but falls back to the legacy "none" protocol if V2 isn't supported.
 *
 * On 3.0, `spawn` returns a process with a `wait()` method (lazy) that
 * accumulates stdout/stderr. This is a thin convenience wrapper.
 */
/** How long to wait for `su` before deciding the prompt went unanswered. */
const SU_TIMEOUT_MS = 60_000;

/** Reject if a promise takes too long, with a message a person can act on. */
async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  message: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function spawnText(adb: Adb, command: readonly string[]): Promise<string> {
  const shell = adb.subprocess.shellProtocol;
  if (shell && shell.isSupported) {
    // `shell.spawn(...)` returns a lazy `Promise<AdbShellProtocolProcess>`
    // that also implements `Wait<WaitResult<Uint8Array>, WaitResult<string>>`.
    // That means we have TWO ways to get the result:
    //   • `await procPromise.wait()`            → `WaitResult<Uint8Array>`
    //                                              (raw bytes; `result.stdout` is a Uint8Array)
    //   • `await procPromise.wait().toString()` → `WaitResult<string>`
    //                                              (decoded UTF-8; `result.stdout` is a string)
    //
    // Calling `.toString()` directly on `result.stdout` (a Uint8Array) is
    // a footgun: `Uint8Array.prototype.toString()` returns a comma-separated
    // list of byte values, not the bytes interpreted as text. Every parser
    // downstream (parseProcStat, parseMeminfo, parsePackageList, …) would
    // then see garbage like "112,97,99,107,97,103,101,58,..." and return
    // empty results — which is why the AppManager and SystemMonitor panels
    // came up empty even on a real device.
    //
    // The fix is to ask the spawner to give us the *decoded* form by
    // calling `.toString()` on the lazy promise (not on the Uint8Array).
    const procPromise = shell.spawn(command);
    const result = await procPromise.wait().toString();
    if (result.exitCode !== 0) {
      throw new Error(
        `Command failed (exit ${result.exitCode}): ${command.join(" ")}\n` +
          (result.stderr || result.stdout),
      );
    }
    return result.stdout;
  }
  // Fallback: none-protocol has no `wait()` helper, so we accumulate
  // output manually.
  const proc = await adb.subprocess.noneProtocol.spawn(command);
  const decoder = new TextDecoder();
  let text = "";
  const reader = proc.output.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  await proc.exited;
  return text;
}

/**
 * Like `spawnText`, but returns stdout as raw `Uint8Array` instead of
 * a decoded UTF-8 string. Used for binary extraction (icons, APKs).
 *
 * Throws on non-zero exit so callers can distinguish "command failed"
 * from "command succeeded with empty output" — the icon-extraction
 * caller treats both as "no icon" but the type system should keep the
 * two paths separate.
 */
async function spawnBinary(adb: Adb, command: readonly string[]): Promise<Uint8Array> {
  const shell = adb.subprocess.shellProtocol;
  if (shell && shell.isSupported) {
    const procPromise = shell.spawn(command);
    const result = await procPromise.wait();
    if (result.exitCode !== 0) {
      throw new Error(
        `Command failed (exit ${result.exitCode}): ${command.join(" ")}\n` +
          (result.stderr ? new TextDecoder().decode(result.stderr) : ""),
      );
    }
    return result.stdout;
  }
  // Fallback: none-protocol streams raw chunks; concat into one Uint8Array.
  const proc = await adb.subprocess.noneProtocol.spawn(command);
  const chunks: Uint8Array[] = [];
  const reader = proc.output.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  await proc.exited;
  let total = 0;
  for (const c of chunks) total += c.byteLength;
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.byteLength; }
  return out;
}

/**
 * Magic-byte sniff for raster image formats Android actually uses for
 * launcher icons. Anything else (XML adaptive icons, raw drawables,
 * 9-patch text headers) is useless to a browser `<img>`.
 *
 *  • PNG  : 89 50 4E 47 0D 0A 1A 0A
 *  • WebP : 52 49 46 46 ?? ?? ?? ?? 57 45 42 50 ("RIFF....WEBP")
 *  • JPEG : FF D8 FF
 */
function isRasterImage(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  // PNG
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return true;
  // JPEG
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return true;
  // WebP ("RIFF" .... "WEBP")
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return true;
  return false;
}

// ── Package metadata types + parsers ───────────────────────────────────────

/** Result of `aapt2 dump badging <apk>`. */
export interface PackageMeta {
  /** Human-readable app label, e.g. "Settings" or "📱 Files". */
  label: string;
  /** versionName, e.g. "14". */
  versionName: string | null;
  /** versionCode as a number, e.g. 12345. */
  versionCode: number | null;
  /** minSdkVersion, e.g. 24. */
  minSdk: number | null;
  /** targetSdkVersion, e.g. 34. */
  targetSdk: number | null;
  /**
   * Icon resource paths from `aapt2 dump badging`, sorted by extraction
   * preference. PNG / WebP / JPEG raster entries come first (smallest
   * density preferred), followed by XML adaptive-icon entries as a
   * last-resort fallback (currently unusable — browsers can't render
   * adaptive-icon XML — but kept so future code can render them).
   *
   * Empty if the APK declares no icon at all (rare).
   */
  iconCandidates: string[];
  /** Whether the APK declares `android:debuggable="true"`. */
  debuggable: boolean;
}

/**
 * A single Android component (Activity / Service / Receiver / Provider)
 * declared in the package's manifest, as surfaced by `dumpsys package`.
 *
 * The className is fully qualified (e.g. `com.foo.bar/.MainActivity`).
 * `intentActions` only lists action names declared via `<intent-filter>`;
 * we don't surface categories, data spec, or authorities — those are
 * noisier and rarely useful for the "what can this app actually do?"
 * question we're answering here.
 */
export interface AppComponent {
  /** Fully qualified class name (e.g. `com.foo/.MainActivity`). */
  className: string;
  /** Required permission to use this component, or null if unprotected. */
  permission: string | null;
  /**
   * Whether the component is exported (i.e. callable from outside the
   * app). Derived from the dumpsys entry: components without a
   * `Permission: null` are typically exported, and components with
   * `android:permission` on the tag are gated. We treat "no permission
   * required" as exported for the user's mental model — a non-exported
   * component requires a permission to reach, so the absence of one is
   * the common case and matches the platform's default.
   */
  exported: boolean;
  /** Action names declared via <intent-filter>, in declaration order. */
  intentActions: string[];
}

export interface PackageDetails {
  /** Component enabled state: "enabled", "disabled", "default". */
  enabled: boolean;
  /** First install time as ISO string, or null if unknown. */
  firstInstallTime: string | null;
  /** Last update time as ISO string, or null if unknown. */
  lastUpdateTime: string | null;
  /** Permissions currently granted to the app (runtime + install-time). */
  grantedPermissions: string[];
  /** All permissions the app declared in its manifest. */
  requestedPermissions: string[];
  /** Primary CPU ABI, e.g. "arm64-v8a". */
  primaryCpuAbi: string | null;
  /** The path the package was loaded from. */
  codePath: string | null;
  /** User 0 install location flag (0=auto, 1=internal, 2=external). */
  installLocation: number | null;
  /** Activities declared in the manifest (parsed from dumpsys). */
  activities: AppComponent[];
  /** Services declared in the manifest (parsed from dumpsys). */
  services: AppComponent[];
  /** Broadcast receivers declared in the manifest (parsed from dumpsys). */
  receivers: AppComponent[];
  /** Content providers declared in the manifest (parsed from dumpsys). */
  providers: AppComponent[];
}

/**
 * Parse `aapt2 dump badging <apk>` output. Example:
 *   package: name='com.android.settings' versionCode='36' versionName='14'
 *   sdkVersion:'24'
 *   targetSdkVersion:'34'
 *   application-label:'Settings'
 *   application-label-ar:'الإعدادات'
 *   application-icon-160:'res/mipmap-anydpi/ic_launcher.xml'
 *   application: label='Settings' icon='res/...' debuggable
 *
 * `aapt2 dump badging` is very chatty (every locale gets its own label
 * line), so we just take the first `application-label:` and the smallest
 * `application-icon-*` resource (smallest density is the most portable).
 */
/** Decode a base64 string into bytes (helper output is ASCII). */
function base64ToBytes(b64: string): Uint8Array | null {
  try {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function base64ToUtf8(b64: string): string | null {
  const bytes = base64ToBytes(b64);
  if (!bytes) return null;
  try {
    return new TextDecoder("utf-8").decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Parse `M\tb64(pkg)\tb64(label)\tb64(versionName)\tversionCode\tminSdk\ttargetSdk\tdebug`.
 * The helper writes one line per installed application.
 */
export function parseAppIndexMeta(out: string): Record<string, PackageMeta> {
  const result: Record<string, PackageMeta> = {};
  for (const raw of out.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("M\t")) continue;
    const p = line.split("\t");
    if (p.length < 8) continue;
    const pkg = base64ToUtf8(p[1]);
    if (!pkg) continue;
    const label = base64ToUtf8(p[2]) ?? "";
    const versionName = base64ToUtf8(p[3]);
    const versionCode = Number.parseInt(p[4], 10);
    const minSdk = Number.parseInt(p[5], 10);
    const targetSdk = Number.parseInt(p[6], 10);
    result[pkg] = {
      label: label || pkg,
      versionName: versionName || null,
      versionCode: Number.isFinite(versionCode) && versionCode > 0 ? versionCode : null,
      minSdk: Number.isFinite(minSdk) && minSdk > 0 ? minSdk : null,
      targetSdk: Number.isFinite(targetSdk) && targetSdk > 0 ? targetSdk : null,
      iconCandidates: [],
      debuggable: p[7] === "1",
    };
  }
  return result;
}

function parseAaptBadging(text: string): PackageMeta | null {
  let label: string | null = null;
  /** Every `application-icon-<dpi>: '<res>'` entry, in encounter order. */
  const iconEntries: Array<{ dpi: number; res: string }> = [];
  let versionName: string | null = null;
  let versionCode: number | null = null;
  let minSdk: number | null = null;
  let targetSdk: number | null = null;
  let debuggable = false;

  for (const line of text.split("\n")) {
    if (!label) {
      const m = line.match(/^application-label:\s*'((?:[^'\\]|\\.)*)'/);
      if (m) label = unescapeAaptString(m[1]);
    }
    const icon = line.match(/^application-icon-(\d+):\s*'([^']+)'/);
    if (icon) {
      const dpi = Number.parseInt(icon[1], 10);
      const res = icon[2];
      if (Number.isFinite(dpi)) iconEntries.push({ dpi, res });
    }
    const verLine = line.match(/^package:\s*name='[^']+'\s+versionCode='([^']+)'\s+versionName='([^']+)'/);
    if (verLine && versionName === null) {
      versionCode = Number.parseInt(verLine[1], 10);
      versionName = verLine[2];
    }
    const sdkLine = line.match(/^sdkVersion:\s*'(\d+)'/);
    if (sdkLine) minSdk = Number.parseInt(sdkLine[1], 10);
    const targetLine = line.match(/^targetSdkVersion:\s*'(\d+)'/);
    if (targetLine) targetSdk = Number.parseInt(targetLine[1], 10);
    // `application: label='…' icon='…' debuggable` → check for `debuggable`.
    if (/^application:/.test(line) && /\bdebuggable\b/.test(line)) {
      debuggable = true;
    }
  }

  if (label === null && versionName === null) return null;

  // Sort icon candidates: raster first (smallest DPI), then XML adaptive.
  // Smaller DPI = lower resolution = the most portable render target.
  iconEntries.sort((a, b) => {
    const aXml = a.res.endsWith(".xml") ? 1 : 0;
    const bXml = b.res.endsWith(".xml") ? 1 : 0;
    if (aXml !== bXml) return aXml - bXml;
    return a.dpi - b.dpi;
  });
  const iconCandidates = iconEntries.map((e) => e.res);

  return {
    label: label ?? "",
    versionName,
    versionCode: Number.isFinite(versionCode) ? versionCode : null,
    minSdk,
    targetSdk,
    iconCandidates,
    debuggable,
  };
}

/** Unescape aapt2's backslash-escaped strings (`\\'`, `\\n`, etc.). */
function unescapeAaptString(s: string): string {
  return s
    .replace(/\\'/g, "'")
    .replace(/\\\\/g, "\\")
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t");
}

/**
 * Parse `dumpsys package <pkg>` output. Only the fields we display in
 * the App Manager UI are extracted — there's a lot of internal
 * machinery in this dump that we ignore.
 */
function parseDumpsysPackage(text: string, pkg: string): PackageDetails {
  const lines = text.split("\n");
  const result: PackageDetails = {
    enabled: true,
    firstInstallTime: null,
    lastUpdateTime: null,
    grantedPermissions: [],
    requestedPermissions: [],
    primaryCpuAbi: null,
    codePath: null,
    installLocation: null,
    activities: [],
    services: [],
    receivers: [],
    providers: [],
  };

  let inRequested = false;
  let inInstall = false;

  /*
   * Component extraction state.
   *
   * `dumpsys package` formats each of the four "Resolver Tables" the
   * same way:
   *
   *   <Kind> Resolver Table:
   *     Non-Data Actions:
   *       <action-name>:
   *         <hash> <pkg>/<className> filter <hash>
   *         Action: "<action-name>"
   *         Category: "..."
   *         ...
   *         Class Name: "<fully-qualified-name>"
   *         Permission: "<perm>"  (or "null")
   *
   * The action-name header line appears BEFORE the
   * "<hash> ... filter" line that opens a filter group, so we
   * buffer the most recent action name in `pendingAction` and
   * attach it to the pending entry as soon as that entry is
   * created.
   */
  type CompKind = "activity" | "service" | "receiver" | "provider";
  let currentKind: CompKind | null = null;
  let pending: AppComponent | null = null;
  let pendingKind: CompKind | null = null;
  let inActions = false;
  let pendingAction: string | null = null;

  /** Push the pending entry into the right bucket, then reset. */
  const flush = () => {
    if (pending && pendingKind) {
      // Kind → array key. "activity" → "activities", etc. We can't use
      // `<kind>s` because "activity" + "s" = "activitys" (no auto-e
      // insertion) and "service" + "s" is fine but we want one source
      // of truth anyway.
      const bucketKey: keyof Pick<
        PackageDetails, "activities" | "services" | "receivers" | "providers"
      > = pendingKind === "activity" ? "activities"
        : pendingKind === "service" ? "services"
        : pendingKind === "receiver" ? "receivers"
        : "providers";
      result[bucketKey].push(pending);
    }
    pending = null;
    pendingKind = null;
    // NB: do NOT reset pendingAction here — callers that flush() right
    // before creating a new pending need to consume pendingAction
    // afterward. The new pending's intentActions: [pendingAction]
    // assignment clears it.
  };

  for (const raw of lines) {
    const line = raw.trim();

    // Detect the per-package header to know we're inside the right section.
    // (Some dumps include multiple packages' info — `dumpsys package`
    // returns just one but `dumpsys package packages` returns all.)
    if (new RegExp(`\\bPackage\\b.*\\b${escapeRegex(pkg)}\\b`).test(line)) {
      // continue — still inside our package
    }

    const codePath = line.match(/^codePath=([^\s]+)/);
    if (codePath) result.codePath = codePath[1];

    if (/^primaryCpuAbi=/.test(line)) {
      const m = line.match(/^primaryCpuAbi=(\S+)/);
      if (m) result.primaryCpuAbi = m[1];
    }

    if (/^\[Pkg\] firstInstallTime=/.test(line)) {
      const m = line.match(/firstInstallTime=(-?\d+)/);
      if (m) result.firstInstallTime = new Date(Number.parseInt(m[1], 10)).toISOString();
      const lu = line.match(/lastUpdateTime=(-?\d+)/);
      if (lu) result.lastUpdateTime = new Date(Number.parseInt(lu[1], 10)).toISOString();
    }

    const en = line.match(/^enabled=(\d+)/);
    if (en) result.enabled = en[1] !== "0";

    if (/^installLocation=/.test(line)) {
      const m = line.match(/^installLocation=(\d+)/);
      if (m) result.installLocation = Number.parseInt(m[1], 10);
    }

    // Section header for the requested-permissions list.
    if (/^requested permissions:/.test(line)) {
      inRequested = true;
      continue;
    }
    // Section header for the install permissions list.
    if (/^install permissions:/.test(line)) {
      inRequested = false;
      inInstall = true;
      continue;
    }
    // Anything else ends a permission list section. We test against
    // `raw` (not `line`) because the permission-list lines are
    // indented and `line = raw.trim()` has dropped that whitespace.
    if (
      inRequested && !/^\s+android\./.test(raw) && !/^\s+com\./.test(raw)
    ) {
      inRequested = false;
    }
    if (inInstall && line === "") inInstall = false;

    if (inRequested) {
      const m = raw.match(/^\s+(android\.[\w.]+|[a-z][\w.]*\.[\w.]+)/);
      if (m) result.requestedPermissions.push(m[1]);
    }
    if (inInstall) {
      const m = raw.match(/^\s+(android\.[\w.]+|[a-z][\w.]*\.[\w.]+):\s+granted=true/);
      if (m && !result.grantedPermissions.includes(m[1])) {
        result.grantedPermissions.push(m[1]);
      }
    }

    // ── Component tables ─────────────────────────────────────────────
    // Top-level header for one of the four tables. Flush any pending
    // entry from the previous table and switch the bucket.
    if (/^Activity Resolver Table:/.test(line)) {
      flush();
      currentKind = "activity";
      inActions = false;
      continue;
    }
    if (/^Service Resolver Table:/.test(line)) {
      flush();
      currentKind = "service";
      inActions = false;
      continue;
    }
    if (/^Receiver Resolver Table:/.test(line)) {
      flush();
      currentKind = "receiver";
      inActions = false;
      continue;
    }
    if (/^Provider Resolver Table:/.test(line)) {
      flush();
      currentKind = "provider";
      inActions = false;
      continue;
    }

    // A blank line ends the current filter group (and any pending entry
    // we haven't yet promoted via Class Name:).
    if (line === "") {
      flush();
      inActions = false;
      continue;
    }

    // Non-Data Actions sub-header — we're entering the list of intent
    // filters for the current component kind.
    if (/^Non-Data Actions:/.test(line) || /^Actions:/.test(line)) {
      inActions = true;
      continue;
    }

    // The "<hash> <pkg>/<className> filter <hash>" line that opens each
    // filter group. We capture the className here, and finalize the
    // entry when we hit the Class Name: line that follows. The
    // `pendingAction` captured from the preceding action header is
    // attached here and cleared so the next filter group starts fresh.
    //
    // The hash is always lowercase hex (typically 8 chars); we anchor
    // it with `\s+` after to avoid confusing it with an action header
    // like `android.intent.action.MAIN:` that also contains dots and
    // letters.
    if (
      inActions && currentKind &&
      /^\s+[0-9a-f]{6,}\s+\S+\/[\w$.]+\s+filter\s+[0-9a-f]+/.test(raw)
    ) {
      // Flush the previous entry (different className starts here).
      flush();
      const m = raw.match(/^\s+[0-9a-f]+\s+(\S+)\s+filter\s+[0-9a-f]+/);
      if (m) {
        pending = {
          className: m[1],
          permission: null,
          // `exported` is computed below from the Permission: line
          // (no permission required → exported; required perm →
          // gated but still exported behind that perm).
          exported: true,
          intentActions: pendingAction ? [pendingAction] : [],
        };
        pendingKind = currentKind;
        pendingAction = null;
      }
      continue;
    }

    // The action name itself (e.g. "android.intent.action.MAIN:")
    // appears as a header line within Non-Data Actions. The header
    // comes BEFORE the "<hash> ... filter" line that opens the filter
    // group, so we buffer it in `pendingAction` (declared outside the
    // loop so it survives across iterations) and consume it on the
    // "hash filter" line below. Blank lines reset `inActions` to false,
    // but a new action header re-opens it.
    if (/^\s+[\w.]+:\s*$/.test(raw)) {
      pendingAction = line.replace(/:\s*$/, "").trim();
      inActions = true;
      continue;
    }

    // Final form: `Class Name: "com.foo/.Bar"`. dumpsys reprints the
    // FQCN under this key even though the header line above already
    // contained it; we trust this one because it's the canonical
    // representation (handles inner-class `$` mangling consistently).
    if (pending && /^Class Name:\s+"?/.test(line)) {
      const m = line.match(/^Class Name:\s+"?([^"]+)"?/);
      if (m) pending.className = m[1];
      continue;
    }

    // Permission gating the component. "Permission: null" means
    // unprotected (i.e. exported).
    if (pending && /^Permission:/.test(line)) {
      if (/^Permission:\s+null\b/.test(line)) {
        pending.permission = null;
        pending.exported = true;
      } else {
        const m = line.match(/^Permission:\s+(\S+)/);
        if (m) {
          pending.permission = m[1];
          // Components with a `android:permission` are still exported,
          // just gated. Dumpsys doesn't give us a separate "is this
          // android:exported=true" signal cleanly, so we treat the
          // presence of a permission as "still callable, but only
          // by callers holding that permission".
          pending.exported = true;
        }
      }
      continue;
    }

    // `Not exported:` marker (newer Android versions explicitly mark
    // non-exported components).
    if (pending && /^\s*Not exported/.test(raw)) {
      pending.exported = false;
      continue;
    }
  }

  // Final flush — the last component in the file may not be followed by
  // a blank line.
  flush();

  // Fallback: if install permissions section wasn't seen, mark all
  // requested perms as granted (older Android / system apps).
  if (result.grantedPermissions.length === 0 && result.requestedPermissions.length > 0) {
    result.grantedPermissions = [...result.requestedPermissions];
  }

  return result;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ── System monitor types + parsers ────────────────────────────────────────

/** Per-CPU stats from `/proc/stat`. Times are in USER_HZ (typically 100/s). */
export interface CpuTimes {
  user: number;
  nice: number;
  system: number;
  idle: number;
  iowait: number;
  irq: number;
  softirq: number;
  steal: number;
  guest: number;
  guestNice: number;
}

/** A single CPU line from `/proc/stat` (either aggregate or per-core). */
export interface CpuSample {
  /** "cpu" for aggregate, "cpu0", "cpu1", … for per-core. */
  label: string;
  /** Times broken down by category. */
  times: CpuTimes;
}

/** Result of parsing `/proc/stat`. */
export interface CpuStats {
  /** Aggregate across all cores (the "cpu" line). */
  total: CpuSample;
  /** One entry per logical CPU (cpu0, cpu1, …). */
  perCpu: CpuSample[];
}

/**
 * Raw network counters from `/proc/net/dev`, in bytes.
 *
 * The counters are cumulative since boot — the caller diffs two samples
 * to get a rate.
 */
export interface NetCounters {
  /** Bytes received (RX) across all interfaces. */
  rxBytes: number;
  /** Bytes sent (TX) across all interfaces. */
  txBytes: number;
}

/**
 * Raw disk counters from `/proc/diskstats`, in bytes.
 *
 * Cumulative since boot, same deal as the network counters.
 */
export interface DiskCounters {
  /** Bytes read from disk. */
  readBytes: number;
  /** Bytes written to disk. */
  writeBytes: number;
}

/** Network throughput, in bytes per second. */
export interface NetRates {
  rxRate: number;
  txRate: number;
}

/** Disk throughput, in bytes per second. */
export interface DiskRates {
  readRate: number;
  writeRate: number;
}

/**
 * Parse `/proc/net/dev`.
 *
 *   Inter-|   Receive                            |  Transmit
 *    face |bytes packets errs drop fifo frame … |bytes packets …
 *      lo:  1234    12    0    0    0     0    … |  1234    12    …
 *   wlan0:  5678    34    0    0    0     0    … |  9012    56    …
 *
 * The interface name is before the colon; the receive byte count is the
 * first number after it and the transmit byte count is the tenth.
 *
 * The loopback interface is excluded — it mirrors every local socket and
 * would dwarf the real traffic.
 */
function parseNetDev(text: string): NetCounters {
  let rxBytes = 0;
  let txBytes = 0;
  for (const raw of text.split("\n")) {
    const colon = raw.indexOf(":");
    if (colon < 0) continue;
    const iface = raw.slice(0, colon).trim();
    if (!iface || iface === "lo") continue;
    const parts = raw.slice(colon + 1).trim().split(/\s+/).map(Number);
    if (parts.length < 9) continue;
    if (!Number.isFinite(parts[0]) || !Number.isFinite(parts[8])) continue;
    rxBytes += parts[0];
    txBytes += parts[8];
  }
  return { rxBytes, txBytes };
}

/**
 * Parse `/proc/diskstats` and total the sectors read and written.
 *
 *   major minor name reads merged sectors_read ms … writes merged sectors_written …
 *     179     0 sda  1234 12  5678 45 …  2345 6  7890 32 …
 *
 * Field 6 is sectors read and field 10 is sectors written; a sector is
 * always 512 bytes regardless of the device's logical block size.
 *
 * Only whole devices are counted. Partitions (`sda1`), the loop and
 * ram devices, and device-mapper targets (`dm-0`) are skipped — dm-*
 * mirrors the underlying disk, so counting both would double the
 * throughput.
 */
/** Whole block devices only — no partitions, no dm-* mirrors. */
const DISK_NAME_RE = /^(mmcblk\d+|sd[a-z]+|nvme\d+n\d+|vd[a-z]+|xvd[a-z]+)$/;

function parseDiskstats(text: string): DiskCounters {
  const SECTOR = 512;
  let readSectors = 0;
  let writeSectors = 0;
  for (const raw of text.split("\n")) {
    const parts = raw.trim().split(/\s+/);
    if (parts.length < 10) continue;
    const name = parts[2];
    if (!DISK_NAME_RE.test(name)) {
      continue;
    }
    const reads = Number.parseInt(parts[5], 10);
    const writes = Number.parseInt(parts[9], 10);
    if (!Number.isFinite(reads) || !Number.isFinite(writes)) continue;
    readSectors += reads;
    writeSectors += writes;
  }
  return { readBytes: readSectors * SECTOR, writeBytes: writeSectors * SECTOR };
}

/**
 * Parse the per-device counters from the per-device `stat` files under
 * `/sys/block`.
 *
 * Modern kernels (4.x+) print the same 17 numbers as `/proc/diskstats`,
 * in the same order, minus the major/minor/name — so the caller prefixes
 * each line with the device name. Older kernels prefix the minor number
 * instead, which shifts every field by one; the field count tells the
 * two layouts apart.
 *
 * In both layouts the numbers after the name are:
 *   reads completed, reads merged, sectors read, ms reading,
 *   writes completed, writes merged, sectors written, ms writing, …
 */
function parseSysBlockStat(text: string): DiskCounters | null {
  const SECTOR = 512;
  let readBytes = 0;
  let writeBytes = 0;
  let matched = false;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const sp = line.indexOf(" ");
    if (sp < 0) continue;
    const name = line.slice(0, sp);
    if (!DISK_NAME_RE.test(name)) continue;
    const nums = line.slice(sp + 1).trim().split(/\s+/).map(Number);
    if (nums.length < 8 || nums.some((n) => !Number.isFinite(n))) continue;
    matched = true;
    // 17 fields = the modern layout; 11 fields = the old one, which
    // carries the minor number first.
    const old = nums.length <= 13;
    const readIdx = old ? 3 : 2;
    const writeIdx = old ? 7 : 6;
    readBytes += nums[readIdx] * SECTOR;
    writeBytes += nums[writeIdx] * SECTOR;
  }
  return matched ? { readBytes, writeBytes } : null;
}

/**
 * Where a device exposes its power draw, and how to read it.
 *
 * There is no single place to look, and no two phones agree on which
 * one they publish:
 *
 * - some ROMs publish a ready-made `power_now` in microwatts;
 * - most publish only the battery current and voltage and leave you to
 *   multiply them out;
 * - some publish an *energy counter* instead — `energy_now`, or the fuel
 *   gauge's `charge_counter` — which has to be differenced over time
 *   before it means anything;
 * - and some publish nothing usable under `/sys/class/power_supply` at
 *   all, but do expose the kernel's **powercap** counters, which measure
 *   what a power domain (usually the CPU cluster) really consumed.
 *
 * The supply is not always called "battery" — fuel gauges call
 * themselves "bms", and some ROMs use "batt".
 *
 * The units come from `include/linux/power_supply.h`: voltages, currents,
 * charges, energies and times are in µV, µA, µAh, µWh and seconds unless
 * stated otherwise.
 */
export type PowerMethod =
  /** `power_now` — microwatts, the device's own figure. */
  | "power_now"
  /** `power_avg` — microwatts, hardware-averaged. */
  | "power_avg"
  /** Instantaneous current × voltage. */
  | "current_x_voltage"
  /** An energy counter in µWh, differenced over time. */
  | "energy_now"
  /** The fuel gauge's charge counter in µAh, differenced over time. */
  | "charge_counter"
  /** The kernel's powercap counters, differenced over time. */
  | "powercap";

export interface PowerSource {
  /** How the wattage is derived from the device's numbers. */
  method: PowerMethod;
  /** The power_supply name, e.g. "battery" or "bms"; empty for powercap. */
  supply: string;
  /** Which file holds the reading. */
  field?: string;
  /** Which file holds the current, for the current_x_voltage method. */
  currentField?: string;
  /** Which file holds the voltage (charge_counter needs it). */
  voltageField?: string;
  /** powercap only: the zones that make up the figure. */
  zones?: PowercapZone[];
  /**
   * Whether the figure covers the whole device or only part of it.
   * The battery measures the whole device; a powercap CPU zone does not.
   */
  scope: "device" | "subsystem";
}

/** One powercap power zone. */
export interface PowercapZone {
  /** Full sysfs directory, e.g. "/sys/class/power_cap/cpufreq/cpu0". */
  path: string;
  /** The zone's own name, e.g. "cpu0". */
  name: string;
  /** The energy counter's wrap-around range in microjoules. */
  maxEnergyRangeUj: number | null;
}

/** Battery level/status read independently of the power source. */
export interface BatteryReading {
  /** Charge percentage, 0–100. */
  capacity: number;
  /** "Charging" / "Discharging" / "Full" / null when unknown. */
  status: string | null;
}

/** One reading of the device's power draw. */
export interface PowerSample {
  /** Whole-device power draw in milliwatts. */
  milliwatts: number;
  /** Battery current in milliamps — negative while discharging. */
  currentMa: number | null;
  /** Battery voltage in millivolts. */
  voltageMv: number | null;
  /** "Charging" / "Discharging" / "Full" / … */
  status: string | null;
  /** Battery charge percentage. */
  capacity: number | null;
}

/**
 * Parse the `readBattery` sysfs loop output:
 *   <name>|<type>|<capacity>|<status>
 * Prefers type=Battery, then battery-like names, then any valid entry.
 */
export function parseBatteryReading(text: string): BatteryReading | null {
  let fallback: BatteryReading | null = null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split("|");
    if (parts.length < 3) continue;
    const name = parts[0].trim();
    const type = parts[1].trim().toLowerCase();
    const capacity = num(parts[2]);
    if (capacity === null || capacity < 0 || capacity > 100) continue;
    const status = parts[3]?.trim() || null;
    const rec: BatteryReading = { capacity, status };
    if (type === "battery") return rec;
    if (!fallback && /batt|bms|fuel/i.test(name)) fallback = rec;
    else if (!fallback) fallback = rec;
  }
  return fallback;
}

/** Parse the fallback `dumpsys battery` output. */
export function parseBatteryDumpReading(text: string): BatteryReading | null {
  const level = /^\s*level:\s*(\d+)\s*$/m.exec(text);
  if (!level) return null;
  const capacity = Number.parseInt(level[1], 10);
  if (!Number.isFinite(capacity) || capacity < 0 || capacity > 100) return null;
  const statusNum = /^\s*status:\s*(\d+)\s*$/m.exec(text);
  const names: Record<number, string> = {
    1: "Unknown",
    2: "Charging",
    3: "Discharging",
    4: "Not charging",
    5: "Full",
  };
  const status = statusNum ? names[Number.parseInt(statusNum[1], 10)] ?? null : null;
  return { capacity, status };
}

/** Parse a number out of a sysfs value, or null if it is not one. */
function num(v: string | undefined): number | null {
  if (v === undefined) return null;
  const n = Number.parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * The current and voltage files to try, best first.
 *
 * `current_avg` / `voltage_avg` are the kernel's names; some vendor
 * kernels spell them `current_average` / `voltage_average`, so both are
 * tried — the average is the fallback for fuel gauges that only smooth
 * their readings.
 */
const CURRENT_FIELDS = ["current_now", "current_avg", "current_average"];
const VOLTAGE_FIELDS = ["voltage_now", "voltage_avg", "voltage_average"];

/**
 * Parse the output of the power-supply enumeration into
 * supply → property map.
 *
 * Each line is "<supply> <key>=<value>", with the key lower-cased so
 * the `uevent` form (`POWER_SUPPLY_CURRENT_NOW`) and the file form
 * (`current_now`) merge into one entry.
 */
function parsePowerSupplies(text: string): Map<string, Record<string, string>> {
  const out = new Map<string, Record<string, string>>();
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    // The powercap lines share the output; they are parsed separately.
    if (!line || line.startsWith("PC ")) continue;
    const sp = line.indexOf(" ");
    if (sp < 0) continue;
    const supply = line.slice(0, sp);
    const kv = line.slice(sp + 1);
    const eq = kv.indexOf("=");
    if (eq < 0) continue;
    const key = kv.slice(0, eq).trim().toLowerCase();
    const val = kv.slice(eq + 1).trim();
    if (!key || !val) continue;
    let rec = out.get(supply);
    if (!rec) {
      rec = {};
      out.set(supply, rec);
    }
    rec[key] = val;
  }
  return out;
}


/**
 * A powercap zone as the probe found it, before one is chosen.
 */
interface RawPowercapZone {
  /** Full sysfs directory of the zone. */
  path: string;
  /** The control type, e.g. "cpufreq" or "intel-rapl". */
  control: string;
  /** The zone's own name, e.g. "cpu0". */
  name: string;
  /** The energy counter, in microjoules. */
  energyUj: number | null;
  /** The energy counter's wrap-around range, in microjoules. */
  maxEnergyRangeUj: number | null;
  /** The instantaneous power figure, in microwatts. */
  powerUw: number | null;
}

/**
 * Parse the powercap zone lines of the probe.
 *
 * Each line looks like
 *
 *   PC /sys/class/power_cap/cpufreq/cpu0 cpufreq cpu0 name=cpu0 energy_uj=… max=… power_uw=…
 *
 * The control type is the directory under /sys/class/power_cap and the
 * zone is the directory below that.
 */
function parsePowercapZones(text: string): RawPowercapZone[] {
  const out: RawPowercapZone[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("PC ")) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 4) continue;
    const rec: Record<string, string> = {};
    for (const p of parts.slice(4)) {
      const eq = p.indexOf("=");
      if (eq < 0) continue;
      const val = p.slice(eq + 1);
      if (!val) continue;
      rec[p.slice(0, eq).toLowerCase()] = val;
    }
    out.push({
      path: parts[1],
      control: parts[2],
      name: rec.name ?? parts[3],
      energyUj: num(rec.energy_uj),
      maxEnergyRangeUj: num(rec.max),
      powerUw: num(rec.power_uw),
    });
  }
  return out;
}

/**
 * How likely a supply is to be the phone's battery — lower is better.
 *
 * A supply that declares another type (USB, mains, wireless) measures
 * the power flowing through the charger, not the device's own draw, so
 * it gets rank 9 and is skipped.
 */
function supplyRank(name: string, rec: Record<string, string>): number {
  const type = (rec.type ?? "").toLowerCase();
  if (type === "battery") return 0;
  const l = name.toLowerCase();
  if (l === "battery" || l === "batt") return 1;
  if (l === "bms") return 2;
  if (l.includes("battery")) return 3;
  if (type) return 9;
  return 4;
}

/**
 * Choose the best power source out of what the device actually
 * published.
 *
 * The battery comes first: its power flow *is* the device's power draw.
 * Only a battery measures that — a USB or mains supply measures the
 * power going *in*, which is a different number entirely.
 *
 * The powercap counters are the fallback. They are real measurements,
 * but they cover one power domain (usually the CPU cluster), not the
 * whole device, so the UI has to say so.
 */
function pickPowerSource(
  supplies: Map<string, Record<string, string>>,
  zones: RawPowercapZone[],
): PowerSource | null {
  const names = [...supplies.keys()].sort((a, b) => {
    const ra = supplyRank(a, supplies.get(a)!);
    const rb = supplyRank(b, supplies.get(b)!);
    return ra - rb || a.localeCompare(b);
  });

  for (const supply of names) {
    const rank = supplyRank(supply, supplies.get(supply)!);
    // A charger or a USB port measures the wrong thing.
    if (rank >= 9) continue;
    const rec = supplies.get(supply)!;

    // The device's own figure beats anything we work out ourselves.
    const power = num(rec.power_now);
    if (power !== null && power > 0) {
      return {
        method: "power_now",
        supply,
        field: "power_now",
        scope: "device",
      };
    }
    const powerAvg = num(rec.power_avg);
    if (powerAvg !== null && powerAvg > 0) {
      return {
        method: "power_avg",
        supply,
        field: "power_avg",
        scope: "device",
      };
    }

    // Instantaneous current × voltage.
    //
    // A current of exactly zero is what a fuel gauge that is not
    // reporting looks like, so a non-zero reading wins over it — and
    // over the counters below, which need a tick to produce a figure.
    const pair = (nonZeroOnly: boolean) => {
      for (const cf of CURRENT_FIELDS) {
        const current = num(rec[cf]);
        if (current === null) continue;
        if (nonZeroOnly && current === 0) continue;
        for (const vf of VOLTAGE_FIELDS) {
          if (num(rec[vf]) === null) continue;
          return { cf, vf };
        }
      }
      return null;
    };
    const live = pair(true);
    if (live) {
      return {
        method: "current_x_voltage",
        supply,
        currentField: live.cf,
        voltageField: live.vf,
        scope: "device",
      };
    }

    // An energy counter: the energy that went through the battery.
    const energyField = num(rec.energy_now) !== null ? "energy_now" : null;
    if (energyField) {
      return {
        method: "energy_now",
        supply,
        field: energyField,
        scope: "device",
      };
    }
    if (num(rec.energy_avg) !== null) {
      return {
        method: "energy_now",
        supply,
        field: "energy_avg",
        scope: "device",
      };
    }

    // The fuel gauge's charge counter, turned into a current.
    if (num(rec.charge_counter) !== null && num(rec.voltage_now) !== null) {
      return {
        method: "charge_counter",
        supply,
        field: "charge_counter",
        voltageField: "voltage_now",
        scope: "device",
      };
    }

    // A zero current is still what the device reports — better than
    // nothing at all.
    const zero = pair(false);
    if (zero) {
      return {
        method: "current_x_voltage",
        supply,
        currentField: zero.cf,
        voltageField: zero.vf,
        scope: "device",
      };
    }
  }

  return pickPowercapSource(zones);
}

/**
 * Prefer a power domain that covers the battery, then a CPU package.
 */
function controlRank(control: string): number {
  const l = control.toLowerCase();
  if (l.includes("battery") || l.includes("psys")) return 0;
  if (l.includes("rapl")) return 1;
  return 2;
}

/**
 * Pick the powercap zones to use, if the device has them.
 *
 * Only the *top* zones of a control type are used: the kernel nests a
 * zone's sub-zones inside it (a RAPL package holds its core and uncore
 * sub-zones), and adding both levels would count the same energy twice.
 */
function pickPowercapSource(zones: RawPowercapZone[]): PowerSource | null {
  const byControl = new Map<string, RawPowercapZone[]>();
  for (const z of zones) {
    const list = byControl.get(z.control) ?? [];
    list.push(z);
    byControl.set(z.control, list);
  }
  const controls = [...byControl.keys()].sort((a, b) => {
    const ra = controlRank(a);
    const rb = controlRank(b);
    return ra - rb || a.localeCompare(b);
  });

  for (const control of controls) {
    const list = byControl.get(control)!;
    const scope: PowerSource["scope"] =
      controlRank(control) === 0 ? "device" : "subsystem";
    // Prefer the zones that publish an instantaneous power figure.
    const withPower = list.filter((z) => z.powerUw !== null);
    if (withPower.length) {
      return {
        method: "powercap",
        supply: "",
        zones: withPower.map(toPowercapZone),
        scope,
      };
    }
    const withEnergy = list.filter((z) => z.energyUj !== null);
    if (withEnergy.length) {
      return {
        method: "powercap",
        supply: "",
        zones: withEnergy.map(toPowercapZone),
        scope,
      };
    }
  }
  return null;
}

/**
 * Keep only the characters that are safe in a shell path. The zone
 * directory comes from the device, and it ends up in a command.
 */
function toPowercapZone(z: RawPowercapZone): PowercapZone {
  const path = z.path
    .split("/")
    .map((seg) => seg.replace(/[^A-Za-z0-9_.:-]/g, ""))
    .filter(Boolean)
    .join("/");
  return {
    path: `/${path}`,
    name: z.name.replace(/[^A-Za-z0-9_.:-]/g, ""),
    maxEnergyRangeUj: z.maxEnergyRangeUj,
  };
}

/**
 * Difference two network samples into a rate. `dtSec` is the wall-clock
 * time between the two samples; without it there is no way to turn bytes
 * into bytes-per-second.
 */
export function computeNetworkRates(
  prev: NetCounters | null,
  next: NetCounters,
  dtSec: number,
): NetRates {
  if (!prev || dtSec <= 0) return { rxRate: 0, txRate: 0 };
  return {
    rxRate: Math.max(0, (next.rxBytes - prev.rxBytes) / dtSec),
    txRate: Math.max(0, (next.txBytes - prev.txBytes) / dtSec),
  };
}

/** Difference two disk samples into a rate. */
export function computeDiskRates(
  prev: DiskCounters | null,
  next: DiskCounters,
  dtSec: number,
): DiskRates {
  if (!prev || dtSec <= 0) return { readRate: 0, writeRate: 0 };
  return {
    readRate: Math.max(0, (next.readBytes - prev.readBytes) / dtSec),
    writeRate: Math.max(0, (next.writeBytes - prev.writeBytes) / dtSec),
  };
}

/**
 * Memory figures from `/proc/meminfo`. All values are in kibibytes (KiB).
 *
 * `available` is either `MemAvailable` (kernel 3.14+) or a fallback
 * estimate of `MemFree + Buffers + Cached` for older kernels.
 */
export interface MemoryInfo {
  total: number;
  free: number;
  available: number;
  buffers: number;
  cached: number;
  swapTotal: number;
  swapFree: number;
  dirty: number;
  /** Where `available` came from — useful for the UI tooltip. */
  availableSource: "MemAvailable" | "fallback";
}

/** Single row from `ps -A`. */
export interface ProcessInfo {
  pid: number;
  /** Process owner (e.g. "u0_a42", "system", "root"). */
  user: string;
  /** Process / command name (often the package name on Android). */
  name: string;
  /** CPU percentage as reported by the device — may exceed 100 for
   *  multi-threaded processes on older toybox. */
  cpuPercent: number;
  /** Memory percentage of total RAM. */
  memPercent: number;
  /** Resident set size in KiB. Null if the device's toybox doesn't
   *  support the RSS column (rare; we fall back to no-RSS in that case). */
  rssKb: number | null;
}

/** Sum of all non-idle times; useful for the "compute usage" denominator. */
function cpuTotal(t: CpuTimes): number {
  return t.user + t.nice + t.system + t.idle + t.iowait
    + t.irq + t.softirq + t.steal + t.guest + t.guestNice;
}

/** Idle time only (idle + iowait). */
function cpuIdle(t: CpuTimes): number {
  return t.idle + t.iowait;
}

/**
 * Parse `/proc/stat` output. Each line begins with "cpu" or "cpuN" then
 * 10 space-separated integers. Lines we don't recognise are skipped.
 */
function parseProcStat(text: string): CpuStats {
  let total: CpuSample | null = null;
  const perCpu: CpuSample[] = [];

  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("cpu")) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 11) continue;
    const label = parts[0];
    // Skip lines like `cpu` (aggregate) and `cpu0`/`cpu1`/...; ignore
    // `cpufreq`, `cpu_dma_latency`, etc.
    if (label !== "cpu" && !/^cpu\d+$/.test(label)) continue;
    const nums = parts.slice(1, 11).map(Number);
    if (nums.some((n) => !Number.isFinite(n))) continue;
    const times: CpuTimes = {
      user: nums[0],
      nice: nums[1],
      system: nums[2],
      idle: nums[3],
      iowait: nums[4],
      irq: nums[5],
      softirq: nums[6],
      steal: nums[7],
      guest: nums[8],
      guestNice: nums[9],
    };
    const sample: CpuSample = { label, times };
    if (label === "cpu") total = sample;
    else perCpu.push(sample);
  }

  if (!total) {
    // Empty /proc/stat — return zeros so the UI doesn't crash.
    const zero: CpuTimes = {
      user: 0, nice: 0, system: 0, idle: 0, iowait: 0,
      irq: 0, softirq: 0, steal: 0, guest: 0, guestNice: 0,
    };
    return {
      total: { label: "cpu", times: zero },
      perCpu: [],
    };
  }
  return { total, perCpu };
}

/**
 * Parse `/proc/meminfo`. Lines look like:
 *   MemTotal:        7654320 kB
 *   MemFree:          234567 kB
 *   MemAvailable:    3456789 kB    ← only on newer kernels
 *   Buffers:          123456 kB
 *   Cached:          1234567 kB
 *   SwapTotal:             0 kB
 *   SwapFree:              0 kB
 *   Dirty:             1234 kB
 *
 * `MemAvailable` is the modern, kernel-estimated free memory; on older
 * kernels we fall back to `MemFree + Buffers + Cached`.
 */
function parseMeminfo(text: string): MemoryInfo {
  const fields: Record<string, number> = {};
  for (const raw of text.split("\n")) {
    const m = raw.match(/^(\w+):\s+(\d+)/);
    if (m) fields[m[1]] = Number.parseInt(m[2], 10);
  }
  const total = fields["MemTotal"] ?? 0;
  const free = fields["MemFree"] ?? 0;
  const buffers = fields["Buffers"] ?? 0;
  const cached = fields["Cached"] ?? 0;
  const dirty = fields["Dirty"] ?? 0;
  const swapTotal = fields["SwapTotal"] ?? 0;
  const swapFree = fields["SwapFree"] ?? 0;
  let available: number;
  let availableSource: "MemAvailable" | "fallback";
  if (fields["MemAvailable"] !== undefined) {
    available = fields["MemAvailable"];
    availableSource = "MemAvailable";
  } else {
    available = free + buffers + cached;
    availableSource = "fallback";
  }
  return {
    total, free, available, buffers, cached,
    swapTotal, swapFree, dirty, availableSource,
  };
}

/**
 * Parse `ps -A -o PID,USER,NAME,%CPU,%MEM,RSS` output. The first line is
 * the header (we skip it). RSS is optional; pass `hasRss=false` for the
 * fallback path that doesn't request RSS.
 *
 * toybox's `ps` truncates NAME to 15 chars by default; we don't widen
 * it because most Android process names fit. If you need full cmdlines
 * you'd add `-w` but the resulting strings get noisy in a UI column.
 */
function parseProcessList(text: string, hasRss: boolean): ProcessInfo[] {
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  const out: ProcessInfo[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // First line is the header "PID USER …"; skip it.
    if (i === 0 && /^PID\s/.test(line)) continue;
    const parts = line.trim().split(/\s+/);
    if (parts.length < 5) continue;
    const pid = Number.parseInt(parts[0], 10);
    if (!Number.isFinite(pid)) continue;
    const user = parts[1];
    // NAME is the 3rd column; %CPU the 4th; %MEM the 5th; RSS the 6th.
    // The NAME itself may contain spaces in some shells, but toybox
    // truncates to 15 chars with no spaces, so a simple split works.
    const name = parts[2];
    const cpuPercent = Number.parseFloat(parts[3]);
    const memPercent = Number.parseFloat(parts[4]);
    let rssKb: number | null = null;
    if (hasRss && parts.length >= 6) {
      const rss = Number.parseInt(parts[5], 10);
      rssKb = Number.isFinite(rss) ? rss : null;
    }
    out.push({
      pid,
      user,
      name,
      cpuPercent: Number.isFinite(cpuPercent) ? cpuPercent : 0,
      memPercent: Number.isFinite(memPercent) ? memPercent : 0,
      rssKb,
    });
  }
  return out;
}

/**
 * Compute per-CPU busy percentage (0-100) from two consecutive samples.
 * Returns an array the same length as `perCpu`; `null` entries mean we
 * don't have enough data yet (the first tick).
 */
export function computeCpuPercents(
  prev: CpuStats | null,
  next: CpuStats,
): (number | null)[] {
  if (!prev) return next.perCpu.map(() => null);
  return next.perCpu.map((cur, i) => {
    const old = prev.perCpu[i];
    if (!old) return null;
    const dTotal = cpuTotal(cur.times) - cpuTotal(old.times);
    const dIdle = cpuIdle(cur.times) - cpuIdle(old.times);
    if (dTotal <= 0) return 0;
    return Math.max(0, Math.min(100, ((dTotal - dIdle) / dTotal) * 100));
  });
}

/** Convenience re-export of the internal idle/total helpers. */
export const _cpuHelpers = { cpuTotal, cpuIdle };

// ── CPU frequency + GPU ─────────────────────────────────────────────────────

/** One core's clock, in kHz, as the kernel reports it. */
export interface CpuFreq {
  core: number;
  khz: number;
  maxKhz: number | null;
}

/** A core's current cap and the frequencies it accepts, all in kHz. */
export interface CpuFreqLimit {
  core: number;
  curKhz: number;
  /** Hardware ceiling from cpuinfo_max_freq. */
  maxKhz: number;
  /** Current scaling_max_freq ceiling. */
  capKhz: number;
  /** Current scaling_min_freq floor. */
  minKhz: number;
  /** Hardware minimum from cpuinfo_min_freq. */
  hwMinKhz: number;
  /** Sorted selectable frequencies from the kernel (includes max/cap). */
  availableKhz: number[];
}

/** Parse the `F <core> <cur> <max> <cap> <freq...>` lines. */
export function parseCpuFreqLimits(out: string): CpuFreqLimit[] {
  const rows: CpuFreqLimit[] = [];
  for (const raw of out.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("F ")) continue;
    const parts = line.split(/\s+/);
    const core = Number(parts[1]);
    const cur = Number(parts[2]);
    const max = Number(parts[3]);
    const cap = Number(parts[4]);
    const min = Number(parts[5]);
    const hwmin = Number(parts[6]);
    if (
      !Number.isInteger(core) ||
      core < 0 ||
      !Number.isFinite(max) ||
      max <= 0 ||
      !Number.isFinite(cap) ||
      cap <= 0
    ) {
      continue;
    }
    const available = parts
      .slice(7)
      .map(Number)
      .filter((v) => Number.isFinite(v) && v > 0);
    available.push(max, cap);
    const availableKhz = [...new Set(available)].sort((a, b) => a - b);
    rows.push({
      core,
      curKhz: Number.isFinite(cur) && cur > 0 ? cur : 0,
      maxKhz: max,
      capKhz: cap,
      minKhz: Number.isFinite(min) && min > 0 ? min : cap,
      hwMinKhz: Number.isFinite(hwmin) && hwmin > 0 ? hwmin : min,
      availableKhz,
    });
  }
  rows.sort((a, b) => a.core - b.core);
  return rows;
}

/** Where this device publishes the GPU's load and clock. */
export interface GpuSource {
  utilPath: string | null;
  freqPath: string | null;
  label: string;
}

/** One reading of the GPU. Either half can be missing on a given device. */
export interface GpuSample {
  util: number | null;
  mhz: number | null;
}

/** DRAM devfreq clock/limits, all frequencies in Hz. */
export interface DramFreqInfo {
  path: string;
  name: string;
  curHz: number;
  minHz: number;
  maxHz: number;
  hwMinHz: number;
  hwMaxHz: number;
  availableHz: number[];
}

/** DRAM bandwidth devfreq info; cur/max/available are in kBps. */
export interface DramBandwidthInfo {
  path: string;
  name: string;
  curKbps: number;
  load: number | null;
  maxKbps: number | null;
  availableKbps: number[];
}

/** NPU devfreq info; frequencies in Hz, load in percent when reported. */
export interface NpuFreqInfo {
  path: string;
  name: string;
  curHz: number;
  load: number | null;
  maxHz: number | null;
  availableHz: number[];
}

function parseLoadPercent(raw: string): number | null {
  const v = Number(raw.trim());
  return Number.isFinite(v) && v >= 0 && v <= 100 ? v : null;
}

export function parseDramBandwidthInfo(out: string): DramBandwidthInfo | null {
  const rows: DramBandwidthInfo[] = [];
  for (const raw of out.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("B|")) continue;
    const parts = line.split("|");
    const path = parts[1];
    const name = parts[2] || path?.split("/").filter(Boolean).pop() || "dram-bw";
    const cur = Number(parts[3]);
    if (!path || !Number.isFinite(cur) || cur < 0) continue;
    const max = Number(parts[5]);
    const avail = (parts[6] ?? "")
      .trim()
      .split(/\s+/)
      .map(Number)
      .filter((v) => Number.isFinite(v) && v > 0);
    rows.push({
      path,
      name,
      curKbps: cur,
      load: parseLoadPercent(parts[4] ?? ""),
      maxKbps: Number.isFinite(max) && max > 0 ? max : null,
      availableKbps: [...new Set(avail)].sort((a, b) => a - b),
    });
  }
  if (rows.length === 0) return null;
  // Prefer a node that explicitly describes DDR/DRAM over a generic bus
  // bandwidth node; otherwise keep device order.
  const score = (n: string): number => {
    const s = n.toLowerCase();
    if (/ddr|dram/.test(s) && !/llcc/.test(s)) return 3;
    if (/ddr|dram/.test(s)) return 2;
    return 1;
  };
  rows.sort((a, b) => score(b.name) - score(a.name));
  return rows[0];
}

export function parseNpuFreqInfo(out: string): NpuFreqInfo | null {
  const rows: NpuFreqInfo[] = [];
  for (const raw of out.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("N|")) continue;
    const parts = line.split("|");
    const path = parts[1];
    const name = parts[2] || path?.split("/").filter(Boolean).pop() || "npu";
    const cur = Number(parts[3]);
    if (!path || !Number.isFinite(cur) || cur < 0) continue;
    const max = Number(parts[5]);
    const avail = (parts[6] ?? "")
      .trim()
      .split(/\s+/)
      .map(Number)
      .filter((v) => Number.isFinite(v) && v > 0);
    rows.push({
      path,
      name,
      curHz: cur,
      load: parseLoadPercent(parts[4] ?? ""),
      maxHz: Number.isFinite(max) && max > 0 ? max : null,
      availableHz: [...new Set(avail)].sort((a, b) => a - b),
    });
  }
  if (rows.length === 0) return null;
  const score = (n: string): number => {
    const s = n.toLowerCase();
    if (/npu|apu|mdla|nsp/.test(s)) return 3;
    if (/cdsp/.test(s)) return 2;
    return 1;
  };
  rows.sort((a, b) => score(b.name) - score(a.name));
  return rows[0];
}

/** Parse the single `R|path|cur|min|max|available` line. */
export function parseDramFreqInfo(out: string): DramFreqInfo | null {
  for (const raw of out.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("R|")) continue;
    const parts = line.split("|");
    const path = parts[1];
    if (!path) continue;
    const cur = Number(parts[2]);
    const min = Number(parts[3]);
    const max = Number(parts[4]);
    if (!Number.isFinite(cur) || cur <= 0) continue;
    const available = (parts[5] ?? "")
      .trim()
      .split(/\s+/)
      .map(Number)
      .filter((v) => Number.isFinite(v) && v > 0);
    if (Number.isFinite(min) && min > 0) available.push(min);
    if (Number.isFinite(max) && max > 0) available.push(max);
    const availableHz = [...new Set(available)].sort((a, b) => a - b);
    if (availableHz.length === 0) continue;
    return {
      path,
      name: path.split("/").filter(Boolean).pop() ?? "dram",
      curHz: cur,
      minHz: Number.isFinite(min) && min > 0 ? min : availableHz[0],
      maxHz: Number.isFinite(max) && max > 0 ? max : availableHz[availableHz.length - 1],
      hwMinHz: availableHz[0],
      hwMaxHz: availableHz[availableHz.length - 1],
      availableHz,
    };
  }
  return null;
}

/** Parse the `C <core> <cur> <max>` lines from getCpuFrequencies. */
export function parseCpuFreqs(out: string): CpuFreq[] {
  const rows: CpuFreq[] = [];
  for (const raw of out.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("C ")) continue;
    const parts = line.split(/\s+/);
    const core = Number(parts[1]);
    const khz = Number(parts[2]);
    const max = Number(parts[3]);
    if (!Number.isFinite(core) || !Number.isFinite(khz) || khz <= 0) continue;
    rows.push({
      core,
      khz,
      maxKhz: Number.isFinite(max) && max > 0 ? max : null,
    });
  }
  rows.sort((a, b) => a.core - b.core);
  return rows;
}

/**
 * GPU load as a percentage, from whichever shape the vendor node has:
 *
 *   "42"            → 42                        (mali utilisation, kgsl_3d0 gpu_busy_percentage)
 *   "1234 5678"     → busy / total × 100        (kgsl gpubusy: busy and total samples)
 *   "12 34 56"      → the same, third field is the total (MTK ged)
 *
 * A percent node can overshoot slightly (some kernels count a sample
 * twice); clamping keeps the chart inside its axis.
 */
export function parseGpuUtil(raw: string): number | null {
  if (!raw) return null;
  const parts = raw
    .split(/\s+/)
    .map((t) => Number(t))
    .filter((n) => Number.isFinite(n));
  if (!parts.length) return null;
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  if (parts.length === 1) return clamp(parts[0]);
  const denom = parts.length >= 3 ? parts[2] : parts[1];
  if (!denom) return null;
  return clamp((parts[0] / denom) * 100);
}

/**
 * GPU clock in MHz.
 *
 * kgsl and the devfreq class publish Hz; a few vendor nodes publish kHz;
 * a handful already publish MHz. A real GPU clock is never below ~100
 * MHz, which is what makes this guess safe.
 */
export function parseGpuClockMhz(raw: string): number | null {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n >= 1_000_000) return n / 1_000_000;
  if (n >= 1_000) return n / 1_000;
  return n;
}

/** One thermal zone: the kernel's own name for it, and its temperature. */
export interface TempZone {
  type: string;
  celsius: number;
}

/**
 * Parse the `Z <type> <value>` lines from getTemperatures.
 *
 * The unit is not in the file — most kernels print millidegrees
 * ("45000"), a few print degrees ("45"). Anything at or above 1000 is
 * millidegrees; no phone runs at 1000 °C, and no phone reports 0.045 °C.
 * Duplicate zone types are kept: some boards expose the same sensor
 * twice and the second one is not always the same reading.
 */
export function parseThermalZones(out: string): TempZone[] {
  const zones: TempZone[] = [];
  for (const raw of out.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("Z ")) continue;
    // The type can contain spaces on some boards, so split from the right.
    const cut = line.lastIndexOf(" ");
    const type = line.slice(2, cut).trim();
    const v = Number(line.slice(cut + 1));
    if (!type || !Number.isFinite(v)) continue;
    const celsius = v >= 1000 ? v / 1000 : v;
    // A zone reading below absolute zero or above any real silicon is a
    // broken sensor, not a temperature.
    if (celsius < -40 || celsius > 150) continue;
    zones.push({ type, celsius: Math.round(celsius * 10) / 10 });
  }
  return zones;
}
