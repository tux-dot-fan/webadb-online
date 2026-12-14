"use client";

/**
 * The device property lab.
 *
 * Three panels, in the order they get used:
 *
 *   1. **The properties** — everything `getprop` knows, searchable, and
 *      editable. A write is read back before it is called a success.
 *   2. **build.prop** — the files the boot properties came from, with a
 *      backup and a restore. This is the same machinery the identity
 *      editor uses, so the two agree on how a file is patched.
 *   3. **SELinux** — the mode, and a switch. This one is dangerous and
 *      says so: turning SELinux off removes the kernel's own checks
 *      from the phone.
 *
 * The read-only rule
 * ------------------
 * `ro.` properties cannot be set at all — the property service loads
 * them once at boot and then refuses. The editor marks them and does
 * not offer a button, rather than letting the user try and reading
 * "Read-only property" back at them.
 */

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getAdbClient,
  NoDeviceSelectedError,
  type ConnectionState,
} from "@/lib/adb-client";
import type { Locale } from "@/lib/i18n/locales";
import { RootModeToggle } from "@/components/tools/RootModeToggle";
import { interpolate, type ToolsMessages } from "@/lib/tools/messages";
import {
  BUILD_PROP_PATHS,
  backupFileName,
  makeBackup,
  parseBackup,
  patchBuildProp,
  serialiseBackup,
} from "@/lib/tools/identity";
import {
  PERSISTENT_PROPERTIES_PATH,
  checkPropertyWrite,
  parseGetprop,
  parseGetpropValue,
  parsePersistentProperties,
  parseSelinuxMode,
  propertyKind,
  searchProperties,
  selinuxModeArg,
  type DeviceProperty,
  type SelinuxMode,
} from "@/lib/tools/device-props";
import { trackToolEvent } from "@/lib/tools/posthog";

export interface PropertyLabProps {
  locale: Locale;
  messages: ToolsMessages["props"];
  /** The shared messages, for the root-mode switch. */
  common: ToolsMessages["common"];
}

/** The state of one property's write. */
interface WriteState {
  status: "ok" | "failed";
  message?: string;
}

export function PropertyLab({ locale, messages: m, common }: PropertyLabProps) {
  const [state, setState] = useState<ConnectionState>({ kind: "disconnected" });
  const [properties, setProperties] = useState<DeviceProperty[]>([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [writes, setWrites] = useState<Record<string, WriteState>>({});
  const [selinux, setSelinux] = useState<SelinuxMode>("Unknown");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noDevice, setNoDevice] = useState(false);
  const [backupText, setBackupText] = useState<string | null>(null);
  const [backupPath, setBackupPath] = useState<string | null>(null);
  const [confirmSelinux, setConfirmSelinux] = useState(false);

  useEffect(() => {
    const client = getAdbClient();
    void client.tryReconnect();
    return client.subscribe((next) => {
      setState(next);
      if (next.kind !== "connected") {
        setProperties([]);
        setSelinux("Unknown");
        setBackupText(null);
        setBackupPath(null);
      }
    });
  }, []);

  const connected = state.kind === "connected";

  /** Read every property, and the SELinux mode. */
  const readAll = useCallback(async () => {
    setError(null);
    setBusy("read");
    try {
      const client = getAdbClient();
      const output = await client.shellExec(["getprop"]);
      setProperties(parseGetprop(output));
      try {
        setSelinux(parseSelinuxMode(await client.shellExec(["getenforce"])));
      } catch {
        setSelinux("Unknown");
      }
      trackToolEvent("tool_props_read", { tool: "property-lab" });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /** Write one property and read it back. */
  const writeProperty = useCallback(
    async (key: string, value: string) => {
      setError(null);
      setBusy(`write:${key}`);
      try {
        const client = getAdbClient();
        let message: string | undefined;
        try {
          await client.shellExec(["setprop", key, value]);
        } catch (e) {
          // The phone refused. Report its own words.
          message = e instanceof Error ? e.message : String(e);
        }
        const after = parseGetpropValue(
          await client.shellExec(["getprop", key]).catch(() => ""),
        );
        const result = checkPropertyWrite(key, value, after);
        const failed = result.status !== "ok";
        setWrites((w) => ({
          ...w,
          [key]: {
            status: failed ? "failed" : "ok",
            message: failed ? (message ?? result.message) : undefined,
          },
        }));
        setEditing(null);
        trackToolEvent("tool_props_write", {
          tool: "property-lab",
          ok: !failed,
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  /** Back up the build.prop files. */
  const backupBuildProp = useCallback(async () => {
    setError(null);
    setBusy("backup");
    try {
      const client = getAdbClient();
      const files: { path: string; content: string }[] = [];
      for (const path of BUILD_PROP_PATHS) {
        try {
          const bytes = await client.readFileBytes(path);
          files.push({ path, content: new TextDecoder().decode(bytes) });
        } catch {
          /* this phone does not have that file */
        }
      }
      const values: Record<string, string> = {};
      for (const property of properties) values[property.key] = property.value;
      const takenAt = Date.now();
      const backup = makeBackup(values, files, takenAt);
      const text = serialiseBackup(backup);
      const path = backupFileName(takenAt);
      await client.shellExec(["mkdir", "-p", "/data/local/tmp/webadb"]);
      await client.pushBytes(path, new TextEncoder().encode(text));
      setBackupText(text);
      setBackupPath(path);
      trackToolEvent("tool_props_backup", { tool: "property-lab" });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, [properties]);

  /** Put the build.prop files back as they were. */
  const restoreBuildProp = useCallback(async () => {
    setError(null);
    setBusy("restore");
    try {
      const client = getAdbClient();
      const backup = backupText ? parseBackup(backupText) : null;
      if (!backup) {
        setError(m.buildProp.noBackup);
        return;
      }
      for (const file of backup.buildProps) {
        await client.shellExec(["mount", "-o", "remount,rw", "/"]);
        await client.shellExec(["mount", "-o", "remount,rw", file.path]);
        await client.pushBytes(
          file.path,
          new TextEncoder().encode(file.content),
        );
        await client.shellExec(["chmod", "644", file.path]);
        await client.shellExec(["mount", "-o", "remount,ro", file.path]);
      }
      trackToolEvent("tool_props_restore", { tool: "property-lab" });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, [backupText, m.buildProp]);

  /** Change the SELinux mode. */
  const setSelinuxMode = useCallback(
    async (mode: "Permissive" | "Enforcing") => {
      setError(null);
      setBusy("selinux");
      setConfirmSelinux(false);
      try {
        const client = getAdbClient();
        await client.shellExec(["setenforce", String(selinuxModeArg(mode))]);
        const after = parseSelinuxMode(
          await client.shellExec(["getenforce"]).catch(() => ""),
        );
        setSelinux(after);
        if (after !== mode) {
          setError(
            interpolate(m.selinux.notApplied, {
              wanted: mode,
              after: after === "Unknown" ? "?" : after,
            }),
          );
        }
        trackToolEvent("tool_props_selinux", { tool: "property-lab", mode });
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [m.selinux],
  );

  /** The properties that survive a reboot, if the phone lets us read. */
  const [persistent, setPersistent] = useState<DeviceProperty[]>([]);
  const readPersistent = useCallback(async () => {
    try {
      const client = getAdbClient();
      const bytes = await client.readFileBytes(PERSISTENT_PROPERTIES_PATH);
      setPersistent(
        parsePersistentProperties(new TextDecoder().decode(bytes)),
      );
    } catch {
      setPersistent([]);
    }
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    setNoDevice(false);
    try {
      await getAdbClient().connect();
      trackToolEvent("tool_connect", { tool: "property-lab" });
    } catch (e) {
      if (e instanceof NoDeviceSelectedError) {
        setNoDevice(true);
        return;
      }
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const visible = useMemo(
    () => searchProperties(properties, query),
    [properties, query],
  );

  /** One property per row, with a short kind badge. */
  const kindOf = (key: string) => propertyKind(key);

  return (
    <>
      {/* ── The properties ─────────────────────────────────────────── */}
      <section className="tk-panel">
        <h2 className="tk-panel-title">{m.properties.heading}</h2>
        <p className="tk-panel-lead">{m.properties.lead}</p>

        {!connected ? (
          <div className="tk-connect">
            <button
              className="tk-btn tk-btn-primary tk-btn-connect"
              onClick={connect}
            >
              {m.properties.connect}
            </button>
            <p className="tk-hint">{m.properties.connectHint}</p>
            {noDevice && (
              <p className="tk-hint tk-hint-warn">{m.properties.connectHint}</p>
            )}
          </div>
        ) : (
          <>
            <div className="tk-row tk-editor-actions">
              <button
                className="tk-btn"
                disabled={busy !== null}
                onClick={readAll}
              >
                {busy === "read" ? m.properties.reading : m.properties.readAll}
              </button>
              <RootModeToggle messages={common.root} />
            </div>

            {properties.length > 0 && (
              <>
                <input
                  type="search"
                  className="tk-search"
                  placeholder={m.properties.search}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <p className="tk-count">
                  {interpolate(m.properties.count, {
                    shown: String(visible.length),
                    total: String(properties.length),
                  })}
                </p>

                <div className="tk-listwindow tk-props">
                  <table className="tk-table">
                    <thead>
                      <tr>
                        <th>{m.properties.keyColumn}</th>
                        <th>{m.properties.valueColumn}</th>
                        <th>{m.properties.kindColumn}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((property) => {
                        const kind = kindOf(property.key);
                        const write = writes[property.key];
                        return (
                          <tr key={property.key}>
                            <td className="tk-prop-key">
                              <code>{property.key}</code>
                            </td>
                            <td className="tk-prop-value">
                              {editing === property.key ? (
                                <input
                                  type="text"
                                  value={draft}
                                  autoFocus
                                  onChange={(e) => setDraft(e.target.value)}
                                />
                              ) : (
                                <span>{property.value || "—"}</span>
                              )}
                            </td>
                            <td className="tk-prop-kind">
                              <span
                                className={`tk-pill tk-pill-${kind}`}
                                title={m.properties.kindHints[kind]}
                              >
                                {m.properties.kindLabels[kind]}
                              </span>
                              {kind === "read-only" ? (
                                <span className="tk-prop-locked">
                                  {m.properties.readOnly}
                                </span>
                              ) : (
                                <span className="tk-prop-actions">
                                  {editing === property.key ? (
                                    <>
                                      <button
                                        className="tk-btn tk-btn-mini tk-btn-primary"
                                        disabled={busy !== null}
                                        onClick={() =>
                                          void writeProperty(property.key, draft)
                                        }
                                      >
                                        {m.properties.save}
                                      </button>
                                      <button
                                        className="tk-btn tk-btn-mini"
                                        onClick={() => setEditing(null)}
                                      >
                                        {m.properties.cancel}
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      className="tk-btn tk-btn-mini"
                                      onClick={() => {
                                        setEditing(property.key);
                                        setDraft(property.value);
                                      }}
                                    >
                                      {m.properties.edit}
                                    </button>
                                  )}
                                </span>
                              )}
                              {write && (
                                <span
                                  className={`tk-prop-write is-${write.status}`}
                                >
                                  {write.status === "ok"
                                    ? m.properties.written
                                    : `${m.properties.failed}: ${write.message ?? ""}`}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
        {error && <p className="tk-error">{error}</p>}
      </section>

      {/* ── build.prop ─────────────────────────────────────────────── */}
      <section className="tk-panel">
        <h2 className="tk-panel-title">{m.buildProp.heading}</h2>
        <p className="tk-panel-lead">{m.buildProp.lead}</p>
        <p className="tk-hint">{m.buildProp.paths}</p>
        <div className="tk-row tk-editor-actions">
          <button
            className="tk-btn"
            disabled={!connected || busy !== null}
            onClick={backupBuildProp}
          >
            {busy === "backup" ? m.buildProp.backingUp : m.buildProp.backup}
          </button>
          <button
            className="tk-btn"
            disabled={!connected || !backupText || busy !== null}
            onClick={restoreBuildProp}
          >
            {busy === "restore" ? m.buildProp.restoring : m.buildProp.restore}
          </button>
          <button
            className="tk-btn tk-btn-mini"
            disabled={!connected || busy !== null}
            onClick={() => void readPersistent()}
          >
            {m.buildProp.readPersistent}
          </button>
        </div>
        {backupPath && (
          <p className="tk-hint tk-editor-backup">
            {interpolate(m.buildProp.backupWritten, { path: backupPath })}
          </p>
        )}
        {persistent.length > 0 && (
          <>
            <p className="tk-count">{m.buildProp.persistentCount}</p>
            <ul className="tk-plain-list">
              {persistent.map((property) => (
                <li key={property.key}>
                  <code>{property.key}</code> = {property.value}
                </li>
              ))}
            </ul>
          </>
        )}
        {error && <p className="tk-error">{error}</p>}
      </section>

      {/* ── SELinux ────────────────────────────────────────────────── */}
      <section className="tk-panel tk-panel-danger">
        <h2 className="tk-panel-title">{m.selinux.heading}</h2>
        <p className="tk-panel-lead">{m.selinux.lead}</p>
        <p className="tk-danger-note">{m.selinux.danger}</p>
        <div className="tk-row tk-editor-actions">
          <span className="tk-pill tk-pill-kind">{selinux}</span>
          <button
            className="tk-btn"
            disabled={!connected || busy !== null}
            onClick={readAll}
          >
            {m.selinux.read}
          </button>
        </div>
        {confirmSelinux ? (
          <div className="tk-confirm">
            <p className="tk-danger-note">{m.selinux.confirmBody}</p>
            <button
              className="tk-btn tk-btn-danger"
              disabled={busy !== null}
              onClick={() => void setSelinuxMode("Permissive")}
            >
              {m.selinux.confirmYes}
            </button>
            <button
              className="tk-btn"
              onClick={() => setConfirmSelinux(false)}
            >
              {m.selinux.confirmNo}
            </button>
          </div>
        ) : (
          <div className="tk-row tk-editor-actions">
            <button
              className="tk-btn tk-btn-danger"
              disabled={!connected || selinux === "Permissive"}
              onClick={() => setConfirmSelinux(true)}
            >
              {m.selinux.toPermissive}
            </button>
            <button
              className="tk-btn"
              disabled={!connected || selinux === "Enforcing"}
              onClick={() => void setSelinuxMode("Enforcing")}
            >
              {m.selinux.toEnforcing}
            </button>
          </div>
        )}
        <p className="tk-hint">{m.selinux.needsRoot}</p>
      </section>

      <span hidden>{locale}</span>
    </>
  );
}
