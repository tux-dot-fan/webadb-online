"use client";

import { useState, type ChangeEvent } from "react";
import type { AdbSession } from "@/lib/adb-client";
import { extractPackageNameFromApkAsync } from "@/lib/apk-package-name";
import { useI18n } from "@/lib/i18n/provider";
import { Trans } from "@/lib/i18n/trans";

interface Props {
  session: AdbSession;
}

export function ApkInstallPanel({ session }: Props) {
  const { t } = useI18n();
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!f) return;
    setError(null);
    setLast(null);
    setBusy(true);
    setProgress(t("Reading {0} ({1})…", { 0: f.name, 1: formatBytes(f.size) }));
    try {
      const buf = new Uint8Array(await f.arrayBuffer());
      setProgress(t("Pushing {0}…", { 0: f.name }));
      // Sanitize the filename for the device path and make sure it
      // still ends in .apk — `pm install` is happier with a proper
      // extension, and some devices reject anything else outright.
      const safeName = f.name.replace(/[^A-Za-z0-9._-]/g, "_");
      const remotePath = `/data/local/tmp/${
        safeName.toLowerCase().endsWith(".apk") ? safeName : `${safeName}.apk`
      }`;
      await session.adb.sync.write({
        filename: remotePath,
        // `file` accepts a Web ReadableStream<MaybeConsumable<Uint8Array>>.
        // We wrap our raw Uint8Array in a single-shot stream. The cast is
        // safe: Uint8Array is the non-Consumable variant of MaybeConsumable.
        file: new ReadableStream({
          start(controller) {
            controller.enqueue(buf);
            controller.close();
          },
        }) as unknown as Parameters<typeof session.adb.sync.write>[0]["file"],
      });
      setProgress(t("Installing via pm install…"));
      const shell = session.adb.subprocess.shellProtocol;
      if (!shell || !shell.isSupported) {
        throw new Error(t("Device doesn't support Shell V2 protocol"));
      }

      // ─────────────────────────────────────────────────────────────────────
      // Strategy: stream the APK into `pm install` over stdin first.
      //
      // `pm install <path>` (the path form) is deprecated. It asks
      // PackageManager — running as system_server — to open the file
      // itself. On modern Android that read is subject to SELinux and
      // to the file's ownership/context, and when it silently yields
      // nothing PackageManager can print "Success" while installing
      // nothing at all. Google's own guidance (issue 80270303,
      // closed as "Intended Behavior") is that the supported forms are
      //   1. host-side `adb install` (streams via install-write /
      //      install-commit), or
      //   2. `cat file.apk | pm install -S <size>` on the device.
      //
      // Form 2 is what we can reach: we pipe the file into pm's stdin
      // and tell pm how many bytes to expect. The read happens in the
      // shell pipeline, so no cross-process file-open permission is
      // involved and no path-based parsing happens at all.
      //
      // We keep the path form as a fallback because some OEM builds
      // still only accept it.
      // ─────────────────────────────────────────────────────────────────────
      const apkSize = buf.byteLength;
      const streamingArgs = [
        "pm", "install",
        "-S", String(apkSize),
        "-r", "-t", "-d", "-g",
      ];
      let streamFailure = "";
      let streamOut = "";
      let streamErr = "";
      let streamExit: number | null = null;
      try {
        // `shell.spawn()` returns a lazy promise that is BOTH the process
        // (awaitable → AdbShellProtocolProcess with .stdin) and a Wait
        // helper (→ .wait()). Keep the promise so we can use .wait() on
        // it while awaiting it for .stdin.
        const spawnPromise = shell.spawn(streamingArgs);
        const proc = await spawnPromise;
        // Feed the APK into pm's stdin. `pm install -S <n>` reads exactly
        // n bytes from stdin. Writing through the shell protocol's stdin
        // stream means the bytes never touch the filesystem as far as
        // PackageManager is concerned — no SELinux file-read permission
        // required, no path parsing, no truncated-file ambiguity.
        const writer = proc.stdin.getWriter();
        await writer.write(buf);
        await writer.close();
        const streamResult = await spawnPromise.wait().toString();
        streamExit = streamResult.exitCode;
        streamOut = streamResult.stdout ?? "";
        streamErr = streamResult.stderr ?? "";
      } catch (e) {
        streamFailure = e instanceof Error ? e.message : String(e);
      }
      if (streamExit === 0 && /Success/i.test(streamOut)) {
        // `pm install` printing "Success" has not always meant the
        // package landed — verify against the package manager's own
        // listing before we tell the user it worked.
        //
        // To check we need the package name, and we can't guess it:
        // after installation the APK lives at
        // /data/app/<random>/<pkg>-<hash>/base.apk, so the original
        // filename appears nowhere in the installed path. We read the
        // name straight out of the APK's binary AndroidManifest.xml
        // (in the browser, no device tools required).
        setProgress(t("Verifying installation…"));
        const pkgName = await extractPackageNameFromApkAsync(buf);
        let verified = false;
        if (pkgName) {
          const list = await shell
            .spawn(["pm", "list", "packages", pkgName])
            .wait()
            .toString();
          verified = (list.stdout ?? "").includes(pkgName);
        }
        if (verified) {
          setLast(
            `Installed ${f.name} (${pkgName}) → ${streamOut.trim()}`,
          );
        } else if (pkgName) {
          setLast(
            `pm install said "${streamOut.trim()}" but ${pkgName} was not ` +
              `found in the package list afterwards. The APK may be a ` +
              `split/instant app, or the install was rejected silently.`,
          );
        } else {
          setLast(
            `Installed ${f.name} → ${streamOut.trim()}. (Could not read the ` +
              `package name from the manifest to double-check the install.)`,
          );
        }
        setProgress(null);
        shell.spawn(["rm", "-f", remotePath]).wait().catch(() => {});
        return;
      }
      // Streaming install failed — fall through to the path form and
      // report both results if that fails too.
      if (!streamFailure) {
        streamFailure = (
          streamOut.trim() || streamErr.trim() || "(no output)"
        ).trim();
      }

      // Dump the device's own `pm install --help` once per session. The
      // supported flag set varies across Android versions and OEM skins
      // (HyperOS in particular), and reading it beats guessing. The
      // output is attached to any failure so the user can see exactly
      // which flags their build accepts.
      let helpText = "";
      try {
        // `.wait().toString()` — NOT `.wait()` then `.stdout.toString()`.
        // The former decodes UTF-8 for us; the latter calls
        // Uint8Array.prototype.toString() and yields a comma-separated
        // list of byte values ("83,117,99,99,101,115,115,10" instead of
        // "Success\n").
        const helpRes = await shell
          .spawn(["pm", "install", "--help"])
          .wait()
          .toString();
        helpText = (helpRes.stdout || "").trim();
      } catch {
        /* some builds reject --help outright — fine */
      }

      // Flags:
      //   -r  replace an existing installation (keep data)
      //   -t  allow an APK marked android:testOnly="true"
      //   -d  allow a version downgrade (INSTALL_FAILED_VERSION_DOWNGRADE)
      //   -g  grant every runtime permission at install time
      //   --user 0  install for the primary user
      // Note: we deliberately do NOT pass -s. `-s` means "install on shared
      // storage", which Android 11+ rejects for third-party APKs
      // (INSTALL_FAILED_INVALID_INSTALL_LOCATION) and which puts the app
      // in a place the launcher doesn't index.
      const installArgs = [
        "pm", "install",
        "-r",
        "-t",
        "-d",
        "-g",
        remotePath,
      ];
      // `.wait().toString()` gives us decoded UTF-8 strings. See the
      // comment on helpText above for why the order matters.
      const waitResult = await shell.spawn(installArgs).wait().toString();
      let stdout = waitResult.stdout ?? "";
      let stderr = waitResult.stderr ?? "";

      // Some devices reject `--user 0` or `-g` in combination with other
      // flags even though each one is valid on its own. If the full flag
      // set failed, retry with the bare minimum that matches a plain
      // `adb shell pm install -r <path>` on the command line.
      let usedArgs = installArgs;
      if (waitResult.exitCode !== 0 && !/Success/i.test(stdout)) {
        setProgress(t("Install failed with extended flags — retrying minimally…"));
        const fallbackArgs = ["pm", "install", "-r", remotePath];
        const retryResult = await shell
          .spawn(fallbackArgs)
          .wait()
          .toString();
        const retryOut = retryResult.stdout ?? "";
        const retryErr = retryResult.stderr ?? "";
        if (retryResult.exitCode === 0 && /Success/i.test(retryOut)) {
          usedArgs = fallbackArgs;
          stdout = retryOut;
          stderr = retryErr;
        } else {
          // Keep the original error but mention the retry also failed.
          stderr =
            `${stderr}\n(retry with ${fallbackArgs.join(" ")} also failed: ` +
            `${(retryOut.trim() || retryErr.trim() || "no output")})`;
        }
      }

      if (waitResult.exitCode !== 0 || !/Success/i.test(stdout)) {
        // `pm install` reports failures on stdout, not stderr, and the
        // useful part is the INSTALL_FAILED_* token. Surface the whole
        // output plus a stat of the staged file so the user can tell
        // "the APK is bad" from "the device can't read the file".
        let statOut = "";
        try {
          const statRes = await shell
            .spawn(["ls", "-lZ", remotePath])
            .wait()
            .toString();
          statOut = statRes.stdout ?? "";
        } catch {
          /* best effort */
        }
        throw new Error(
          `pm install failed (exit ${waitResult.exitCode})\n\n` +
            (streamFailure
              ? `Streaming install (pm install -S <size>) also failed:\n${streamFailure}\n\n`
              : "") +
            `Command: ${usedArgs.join(" ")}\n\n` +
            `Output:\n${(stdout.trim() || stderr.trim() || "(no output)")}\n` +
            (statOut.trim() ? `\nStaged file:\n${statOut.trim()}` : "") +
            (helpText
              ? `\n\nThis device supports these pm install flags:\n${helpText}`
              : "") +
            `\n\nIf this says INSTALL_PARSE_FAILED_NO_COLLECTED_CERTIFICATES ` +
            `the staged file may be truncated or unreadable — try a ` +
            `different APK. If it says INSTALL_FAILED_UPDATE_INCOMPATIBLE ` +
            `the signing key differs from the installed app — uninstall ` +
            `it first.`,
        );
      }
      setLast(`Installed ${f.name} → ${stdout.trim()}`);
      setProgress(null);
      // Clean up the temp file (best effort).
      shell.spawn(["rm", "-f", remotePath]).wait().catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setProgress(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>{t("Install APK")}</h2>
      <p className="panel-desc">
        <Trans id="Pick a {0} from your computer. It streams over USB to {1}, then {2} runs on the device. Flags used: {3} (replace existing, keep data), {4}(allow test-only APKs), {5} (allow downgrade), {6}(grant runtime permissions). The APK is streamed into {7} over stdin; if that fails the installer retries with the path form and then a bare {8}." values={{ 0: <code>.apk</code>, 1: <code>/data/local/tmp</code>, 2: <code>pm install</code>, 3: <code>-r</code>, 4: <code>-t</code>, 5: <code>-d</code>, 6: <code>-g</code>, 7: <code>pm install -S</code>, 8: <code>pm install -r</code> }} /></p>

      <div className="row" style={{ marginBottom: 12 }}>
        <label className="primary" style={{
          display: "inline-block",
          cursor: busy ? "not-allowed" : "pointer",
          opacity: busy ? 0.6 : 1,
          padding: "8px 14px",
          borderRadius: 6,
          background: "var(--accent)",
          color: "var(--on-accent)",
          fontWeight: 600,
          border: "1px solid var(--accent)",
        }}>
          {(busy ? t("Working…") : t("Choose APK"))}
          <input
            type="file"
            accept=".apk,application/vnd.android.package-archive,application/octet-stream"
            onChange={(e) => void onPick(e)}
            disabled={busy}
            style={{ display: "none" }}
          />
        </label>
        <span className="muted" style={{ fontSize: 13 }}>
          {t("File never leaves your browser.")}</span>
      </div>

      {progress && (
        <div className="banner info" style={{ margin: 0 }}>
          {progress}
        </div>
      )}
      {error && (
        <div className="banner error" style={{ margin: 0 }}>
          {error}
        </div>
      )}
      {last && (
        <div className="banner info" style={{ margin: 0, color: "var(--success)", borderColor: "rgba(81,216,138,0.3)", background: "rgba(81,216,138,0.08)" }}>
          {last}
        </div>
      )}
    </section>
  );
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}