"use client";

/**
 * The crash collector.
 *
 * Three sources, one list, and a grouping that matters more than the
 * list does:
 *
 * - the crash buffer (`logcat -b crash -d`), which holds the whole
 *   crash but forgets the old ones;
 * - the dropbox (`dumpsys dropbox --print`), which survives a reboot;
 * - the tombstones (`/data/tombstones/`), which are the native crash
 *   files and need root.
 *
 * Nothing here writes to the phone. The export is built in the
 * browser from what was read.
 */

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getAdbClient,
  NoDeviceSelectedError,
  type ConnectionState,
} from "@/lib/adb-client";
import type { Locale } from "@/lib/i18n/locales";
import type { ToolsMessages } from "@/lib/tools/messages";
import {
  beautifyStack,
  groupBySignature,
  parseCrashBuffer,
  parseDropbox,
  parseTombstoneList,
  toCsv,
  toJson,
  type CrashEntry,
  type CrashGroup,
} from "@/lib/tools/crash";
import { trackToolEvent } from "@/lib/tools/posthog";

export interface CrashCollectorProps {
  locale: Locale;
  messages: ToolsMessages["crash"];
  common: ToolsMessages["common"];
}

/** The name of a file that is offered for download. */
function downloadName(extension: string): string {
  return `webadb-crashes.${extension}`;
}

export function CrashCollector({ locale, messages: m }: CrashCollectorProps) {
  const [state, setState] = useState<ConnectionState>({ kind: "disconnected" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<CrashEntry[]>([]);
  const [sources, setSources] = useState<{
    crashBuffer: boolean;
    dropbox: boolean;
    tombstones: boolean;
    tombstonesFailed: boolean;
  }>({ crashBuffer: false, dropbox: false, tombstones: false, tombstonesFailed: false });
  const [hideSystem, setHideSystem] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const client = getAdbClient();
    void client.tryReconnect();
    return client.subscribe((next) => setState(next));
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    setBusy("connect");
    try {
      await getAdbClient().connect();
    } catch (e) {
      setError(e instanceof NoDeviceSelectedError ? "no-device" : String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /** Read every source the phone will give. */
  const collect = useCallback(async () => {
    setBusy("collect");
    setError(null);
    const client = getAdbClient();
    const found: CrashEntry[] = [];
    const seen = {
      crashBuffer: false,
      dropbox: false,
      tombstones: false,
      tombstonesFailed: false,
    };
    try {
      const buffer = await client.shellExec(["logcat", "-b", "crash", "-d"]);
      found.push(...parseCrashBuffer(buffer));
      seen.crashBuffer = true;

      const dropbox = await client.shellExec(["dumpsys", "dropbox", "--print"]);
      found.push(...parseDropbox(dropbox));
      seen.dropbox = true;

      // The tombstones live in the system's own directory.
      try {
        const listing = await client.shellExec([
          "sh",
          "-c",
          "ls /data/tombstones 2>/dev/null",
        ]);
        const names = parseTombstoneList(listing);
        seen.tombstones = names.length > 0;
      } catch {
        seen.tombstonesFailed = true;
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setEntries(found);
      setSources(seen);
      setBusy(null);
      trackToolEvent("crashes_read", { kind: "collect", count: found.length });
    }
  }, []);

  const groups = useMemo(() => {
    const all = groupBySignature(entries);
    if (!hideSystem) return all;
    // The framework's own crashes are noise unless you are looking
    // for them: they are not the app's bug.
    return all.filter((group) =>
      group.entries.some((entry) =>
        entry.frames.length === 0
          ? !entry.process.startsWith("com.android.")
          : entry.frames.some((frame) => frame.appFrame),
      ),
    );
  }, [entries, hideSystem]);

  /** The download. */
  const download = useCallback(
    (content: string, extension: string, mime: string) => {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = downloadName(extension);
      anchor.click();
      URL.revokeObjectURL(url);
      trackToolEvent("crashes_export", { kind: extension });
    },
    [],
  );

  const connected = state.kind === "connected";

  return (
    <>
      <section className="tk-panel">
        <h2 className="tk-panel-title">{m.collect.heading}</h2>
        <p className="tk-panel-lead">{m.collect.lead}</p>

        {!connected ? (
          <div className="tk-connect">
            <button
              type="button"
              className="tk-btn tk-btn-primary tk-btn-connect"
              onClick={() => void connect()}
              disabled={busy === "connect"}
            >
              {m.collect.connect}
            </button>
            <p className="tk-hint">{m.collect.connectHint}</p>
          </div>
        ) : (
          <div className="tk-row tk-editor-actions">
            <button
              type="button"
              className="tk-btn tk-btn-primary"
              onClick={() => void collect()}
              disabled={busy === "collect"}
            >
              {busy === "collect" ? m.collect.reading : m.collect.read}
            </button>
            <span className="tk-pill">
              {m.collect.crashBuffer}: {sources.crashBuffer ? "✓" : "—"}
            </span>
            <span className="tk-pill">
              {m.collect.dropbox}: {sources.dropbox ? "✓" : "—"}
            </span>
            <span className="tk-pill">
              {m.collect.tombstones}: {sources.tombstones ? "✓" : "—"}
            </span>
          </div>
        )}

        {sources.tombstonesFailed && (
          <p className="tk-hint">{m.collect.needsRoot}</p>
        )}
        {connected && entries.length === 0 && busy !== "collect" && (
          <p className="tk-listempty">{m.collect.noCrashes}</p>
        )}
      </section>

      {entries.length > 0 && (
        <>
          <section className="tk-panel">
            <h2 className="tk-panel-title">{m.group.heading}</h2>
            <p className="tk-panel-lead">{m.group.lead}</p>

            <div className="tk-row tk-editor-actions">
              <button
                type="button"
                className="tk-btn"
                onClick={() => setHideSystem((prev) => !prev)}
              >
                {hideSystem ? m.group.showSystem : m.group.hideSystem}
              </button>
              <span className="tk-pill">
                {m.group.occurrences}: {groups.length}
              </span>
            </div>

            {groups.length === 0 ? (
              <p className="tk-listempty">{m.collect.noCrashes}</p>
            ) : (
              <div className="tk-tablewrap">
                <table className="tk-table">
                  <thead>
                    <tr>
                      <th>{m.group.signature}</th>
                      <th>{m.group.occurrences}</th>
                      <th>{m.collect.package}</th>
                      <th>{m.collect.time}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((group) => {
                      const first = group.entries[0];
                      const expanded = open === group.signature;
                      return (
                        <>
                          <tr
                            key={group.signature}
                            className="tk-clickable"
                            onClick={() => setOpen(expanded ? null : group.signature)}
                          >
                            <td className="tk-prop-key">{group.label}</td>
                            <td>{group.entries.length}</td>
                            <td>{first.process || "—"}</td>
                            <td>{first.timestamp || "—"}</td>
                          </tr>
                          {expanded && (
                            <tr key={`${group.signature}-stack`}>
                              <td colSpan={4}>
                                <pre className="tk-pre">
                                  {beautifyStack(first).join("\n")}
                                </pre>
                                <p className="tk-hint">{m.group.appFrames}</p>
                              </td>
                            </tr>
                          )}
                        </>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="tk-panel">
            <h2 className="tk-panel-title">{m.export.heading}</h2>
            <p className="tk-panel-lead">{m.export.lead}</p>
            <div className="tk-row tk-editor-actions">
              <button
                type="button"
                className="tk-btn"
                onClick={() => download(toJson(groups), "json", "application/json")}
              >
                {m.export.json}
              </button>
              <button
                type="button"
                className="tk-btn"
                onClick={() => download(toCsv(entries), "csv", "text/csv")}
              >
                {m.export.csv}
              </button>
            </div>
          </section>
        </>
      )}

      {error && <p className="tk-error">{error}</p>}
    </>
  );
}
