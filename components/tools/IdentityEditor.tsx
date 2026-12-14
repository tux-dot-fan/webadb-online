"use client";

/**
 * The identity editor: read what the phone says it is, change it, and
 * put it back if that was a mistake.
 *
 * The order of operations is the whole point
 * ------------------------------------------
 * Nothing is written before the backup exists. The values that are
 * about to be overwritten, and the `build.prop` files they live in,
 * are copied to `/data/local/tmp/webadb/` first — the shell user owns
 * that directory, so the backup survives even when the change that
 * follows goes wrong.
 *
 * Every write is verified
 * -----------------------
 * After each write the value is read back. A phone that refuses the
 * write — because SELinux said no, because the property is read-only,
 * because the settings key is not there — is reported as a failure
 * with the device's own words. Nothing is reported as done unless it
 * was read back.
 *
 * The three kinds of value
 * -----------------------
 * The settings-backed values (the Android ID, the Bluetooth name) are
 * written with `settings put`, which the shell user may do. The boot
 * properties (`ro.product.*`, `ro.serialno`) are read-only after boot,
 * so they need either `resetprop` (Magisk) or a rewritten `build.prop`
 * and a reboot. The tool detects which of the two is available and
 * says which it used.
 */

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getAdbClient,
  NoDeviceSelectedError,
  type ConnectionState,
} from "@/lib/adb-client";
import type { Locale } from "@/lib/i18n/locales";
import { interpolate, type ToolsMessages } from "@/lib/tools/messages";
import {
  BACKUP_DIR,
  BUILD_PROP_PATHS,
  IDENTITY_FIELDS,
  backupFileName,
  makeBackup,
  parseBackup,
  parseSettingValue,
  patchBuildProp,
  serialiseBackup,
  type ApplyOutcome,
  type FieldResult,
  type IdentityValues,
} from "@/lib/tools/identity";
import { trackToolEvent } from "@/lib/tools/posthog";
import { RootModeToggle } from "@/components/tools/RootModeToggle";

export interface IdentityEditorProps {
  locale: Locale;
  messages: ToolsMessages["identity"];
  /** The shared messages, for the root-mode switch. */
  common: ToolsMessages["common"];
}

/** The state of one field's write. */
interface FieldState {
  status: "idle" | "ok" | "failed" | "skipped" | "unchanged";
  message?: string;
}

export function IdentityEditor({
  locale,
  messages: m,
  common,
}: IdentityEditorProps) {
  const [state, setState] = useState<ConnectionState>({ kind: "disconnected" });
  const [current, setCurrent] = useState<IdentityValues | null>(null);
  const [draft, setDraft] = useState<IdentityValues>({});
  const [fields, setFields] = useState<Record<string, FieldState>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noDevice, setNoDevice] = useState(false);
  const [isRoot, setIsRoot] = useState(false);
  const [hasResetprop, setHasResetprop] = useState(false);
  const [backupText, setBackupText] = useState<string | null>(null);
  const [backupPath, setBackupPath] = useState<string | null>(null);
  const [rebootNeeded, setRebootNeeded] = useState(false);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    const client = getAdbClient();
    void client.tryReconnect();
    return client.subscribe((next) => {
      setState(next);
      if (next.kind !== "connected") {
        setCurrent(null);
        setDraft({});
        setFields({});
        setBackupText(null);
        setBackupPath(null);
      }
    });
  }, []);

  const connected = state.kind === "connected";

  /** Read every field, plus the `build.prop` files. */
  const readAll = useCallback(async () => {
    setError(null);
    setBusy("read");
    try {
      const client = getAdbClient();
      const values: IdentityValues = {};

      for (const field of IDENTITY_FIELDS) {
        try {
          let raw = "";
          if (field.kind === "secure-setting" || field.kind === "global-setting") {
            raw = await client.shellExec([
              "settings",
              "get",
              field.namespace!,
              field.key!,
            ]);
          } else {
            raw = await client.shellExec(["getprop", field.prop!]);
          }
          values[field.id] = parseSettingValue(raw);
        } catch {
          values[field.id] = "";
        }
      }

      // The operator falls back to the SIM-specific property.
      if (!values.operator) {
        try {
          const sim = await client.shellExec([
            "getprop",
            "gsm.sim.operator.alpha",
          ]);
          values.operator = parseSettingValue(sim);
        } catch {
          /* leave it empty */
        }
      }

      setCurrent(values);
      setDraft({ ...values });
      setFields({});

      setIsRoot(await client.isRootShell());
      setHasResetprop(await client.hasCommand("resetprop"));

      trackToolEvent("tool_identity_read", { tool: "identity-editor" });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /** Read the `build.prop` files that exist on the phone. */
  const readBuildProps = useCallback(async () => {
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
    return files;
  }, []);

  /** Write one value and read it back. */
  const writeField = useCallback(
    async (
      fieldId: string,
      value: string,
      buildProps: { path: string; content: string }[],
    ): Promise<FieldResult> => {
      const client = getAdbClient();
      const field = IDENTITY_FIELDS.find((f) => f.id === fieldId);
      if (!field) return { id: fieldId, status: "skipped" };

      try {
        if (field.kind === "secure-setting" || field.kind === "global-setting") {
          await client.shellExec([
            "settings",
            "put",
            field.namespace!,
            field.key!,
            value,
          ]);
        } else if (field.kind === "runtime-prop") {
          await client.shellExec(["setprop", field.prop!, value]);
          // The telephony stack keeps its own copy.
          if (field.prop === "gsm.operator.alpha") {
            await client.shellExec(["setprop", "gsm.sim.operator.alpha", value]);
          }
        } else {
          // A `ro.` property: read-only after boot.
          if (hasResetprop) {
            await client.shellExec(["resetprop", "-n", field.prop!, value]);
          } else {
            const host = buildProps.find((f) =>
              new RegExp(`^\\s*${field.prop}\\s*=`, "m").test(f.content),
            );
            if (!host) {
              return {
                id: fieldId,
                status: "failed",
                message: m.editor.notInBuildProp,
              };
            }
            const patched = patchBuildProp(host.content, field.prop!, value);
            await client.shellExec(["mount", "-o", "remount,rw", "/"]);
            await client.shellExec(["mount", "-o", "remount,rw", host.path]);
            await client.pushBytes(host.path, new TextEncoder().encode(patched));
            await client.shellExec(["chmod", "644", host.path]);
            await client.shellExec(["mount", "-o", "remount,ro", host.path]);
          }
        }

        // Read the value back: a write that did not happen is a failure.
        const after =
          field.kind === "secure-setting" || field.kind === "global-setting"
            ? parseSettingValue(
                await client.shellExec([
                  "settings",
                  "get",
                  field.namespace!,
                  field.key!,
                ]),
              )
            : parseSettingValue(
                await client.shellExec(["getprop", field.prop!]),
              );

        if (after !== value) {
          return {
            id: fieldId,
            status: "failed",
            after,
            message: m.editor.notApplied,
          };
        }
        return { id: fieldId, status: "ok", after };
      } catch (e) {
        return {
          id: fieldId,
          status: "failed",
          message: e instanceof Error ? e.message : String(e),
        };
      }
    },
    [hasResetprop, m.editor],
  );

  /** Apply the edited values, after taking a backup. */
  const apply = useCallback(async () => {
    setError(null);
    setRestored(false);
    setBusy("apply");
    setFields({});
    setRebootNeeded(false);
    try {
      const client = getAdbClient();

      // 1. Read the current state — this is what the backup holds.
      const before: IdentityValues = { ...current };
      for (const field of IDENTITY_FIELDS) {
        try {
          const raw =
            field.kind === "secure-setting" || field.kind === "global-setting"
              ? await client.shellExec([
                  "settings",
                  "get",
                  field.namespace!,
                  field.key!,
                ])
              : await client.shellExec(["getprop", field.prop!]);
          before[field.id] = parseSettingValue(raw);
        } catch {
          /* keep what we have */
        }
      }
      const buildProps = await readBuildProps();

      // 2. Write the backup. If this fails, nothing is changed.
      const takenAt = Date.now();
      const backup = makeBackup(before, buildProps, takenAt);
      const text = serialiseBackup(backup);
      const path = backupFileName(takenAt);
      await client.shellExec(["mkdir", "-p", BACKUP_DIR]);
      await client.pushBytes(path, new TextEncoder().encode(text));
      setBackupText(text);
      setBackupPath(path);

      // 3. Write the fields that changed.
      const results: FieldResult[] = [];
      for (const field of IDENTITY_FIELDS) {
        const next = (draft[field.id] ?? "").trim();
        const prev = (before[field.id] ?? "").trim();
        if (next === prev) {
          const unchanged: FieldResult = { id: field.id, status: "skipped" };
          results.push(unchanged);
          setFields((f) => ({
            ...f,
            [field.id]: { status: "unchanged", message: m.editor.unchanged },
          }));
          continue;
        }
        if (!next) {
          results.push({ id: field.id, status: "skipped" });
          setFields((f) => ({
            ...f,
            [field.id]: { status: "skipped", message: m.editor.emptyValue },
          }));
          continue;
        }
        if (field.needsRoot && !(await client.isRootShell())) {
          const result: FieldResult = {
            id: field.id,
            status: "failed",
            message: m.editor.needsRoot,
          };
          results.push(result);
          setFields((f) => ({ ...f, [field.id]: { status: "failed", message: m.editor.needsRoot } }));
          continue;
        }
        const result = await writeField(field.id, next, buildProps);
        results.push(result);
        setFields((f) => ({
          ...f,
          [field.id]:
            result.status === "ok"
              ? { status: "ok" }
              : { status: "failed", message: result.message },
        }));
      }

      const needsReboot = results.some(
        (r) => r.status === "ok" && bootPropIds.has(r.id),
      );
      setRebootNeeded(needsReboot);
      setCurrent({ ...before });

      const outcome: ApplyOutcome = {
        results,
        backupPath: path,
        rebootNeeded: needsReboot,
      };
      trackToolEvent("tool_identity_apply", {
        tool: "identity-editor",
        changed: results.filter((r) => r.status === "ok").length,
        failed: results.filter((r) => r.status === "failed").length,
      });
      void outcome;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, [current, draft, m.editor, readBuildProps, writeField]);

  /** Put the backed-up values back. */
  const restore = useCallback(async () => {
    setError(null);
    setBusy("restore");
    try {
      const client = getAdbClient();
      const backup = backupText ? parseBackup(backupText) : null;
      if (!backup) {
        setError(m.editor.noBackup);
        return;
      }
      const buildProps = backup.buildProps;
      for (const field of IDENTITY_FIELDS) {
        const value = backup.values[field.id];
        if (value === undefined) continue;
        if (field.needsRoot && !(await client.isRootShell())) {
          setFields((f) => ({
            ...f,
            [field.id]: { status: "failed", message: m.editor.needsRoot },
          }));
          continue;
        }
        const result = await writeField(field.id, value, buildProps);
        setFields((f) => ({
          ...f,
          [field.id]:
            result.status === "ok"
              ? { status: "ok" }
              : { status: "failed", message: result.message },
        }));
      }
      setRestored(true);
      trackToolEvent("tool_identity_restore", { tool: "identity-editor" });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, [backupText, m.editor, writeField]);

  /** Download the backup file. */
  const downloadBackup = useCallback(() => {
    if (!backupText) return;
    const blob = new Blob([backupText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "identity-backup.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [backupText]);

  const connect = useCallback(async () => {
    setError(null);
    setNoDevice(false);
    try {
      await getAdbClient().connect();
      trackToolEvent("tool_connect", { tool: "identity-editor" });
    } catch (e) {
      if (e instanceof NoDeviceSelectedError) {
        setNoDevice(true);
        return;
      }
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const dirty = useMemo(() => {
    if (!current) return false;
    return IDENTITY_FIELDS.some(
      (f) => (draft[f.id] ?? "").trim() !== (current[f.id] ?? "").trim(),
    );
  }, [current, draft]);

  return (
    <section className="tk-panel">
      <h2 className="tk-panel-title">{m.editor.heading}</h2>
      <p className="tk-panel-lead">{m.editor.lead}</p>

      {!connected ? (
        <div className="tk-connect">
          <button className="tk-btn tk-btn-primary tk-btn-connect" onClick={connect}>
            {m.editor.connect}
          </button>
          <p className="tk-hint">{m.editor.connectHint}</p>
          {noDevice && <p className="tk-hint tk-hint-warn">{m.editor.connectHint}</p>}
        </div>
      ) : (
        <div className="tk-row tk-editor-actions">
          <button
            className="tk-btn"
            disabled={busy !== null}
            onClick={readAll}
          >
            {busy === "read" ? m.editor.reading : m.editor.read}
          </button>
          {isRoot && <span className="tk-pill tk-pill-ok">{m.editor.rootOn}</span>}
          {hasResetprop && (
            <span className="tk-pill tk-pill-ok">{m.editor.resetpropOn}</span>
          )}
          {!isRoot && <span className="tk-pill">{m.editor.rootOff}</span>}
          {/* The switch is here as well as in the chrome: the message
              that says "this needs root" is the place the user looks
              for the thing that turns root on. */}
          {!isRoot && <RootModeToggle messages={common.root} />}
        </div>
      )}

      {current && (
        <>
          <form
            className="tk-form"
            onSubmit={(e) => {
              e.preventDefault();
              void apply();
            }}
          >
            {IDENTITY_FIELDS.map((field) => {
              const label = m.editor.fields[field.id];
              const fs = fields[field.id];
              return (
                <label className="tk-form-row" key={field.id}>
                  <span className="tk-form-label">
                    {label?.name ?? field.id}
                    {field.needsRoot && (
                      <span className="tk-form-tag">{m.editor.needsRootTag}</span>
                    )}
                  </span>
                  <input
                    type="text"
                    value={draft[field.id] ?? ""}
                    placeholder={label?.placeholder ?? ""}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, [field.id]: e.target.value }))
                    }
                  />
                  {label?.hint && <span className="tk-form-hint">{label.hint}</span>}
                  {fs && (
                    <span className={`tk-form-state is-${fs.status}`}>
                      {fs.status === "ok"
                        ? m.editor.results.ok
                        : fs.status === "failed"
                          ? `${m.editor.results.failed}: ${fs.message ?? ""}`
                          : fs.status === "unchanged"
                            ? m.editor.unchanged
                            : m.editor.results.skipped}
                    </span>
                  )}
                </label>
              );
            })}

            <div className="tk-form-actions">
              <button
                type="submit"
                className="tk-btn tk-btn-primary"
                disabled={busy !== null || !dirty}
              >
                {busy === "apply" ? m.editor.applying : m.editor.apply}
              </button>
              <button
                type="button"
                className="tk-btn"
                disabled={busy !== null || !backupText}
                onClick={restore}
              >
                {busy === "restore" ? m.editor.restoring : m.editor.restore}
              </button>
              <button
                type="button"
                className="tk-btn"
                disabled={!backupText}
                onClick={downloadBackup}
              >
                {m.editor.downloadBackup}
              </button>
            </div>
          </form>

          {backupPath && (
            <p className="tk-hint tk-editor-backup">
              {interpolate(m.editor.backupWritten, { path: backupPath })}
            </p>
          )}
          {rebootNeeded && (
            <p className="tk-hint tk-hint-warn">{m.editor.rebootNeeded}</p>
          )}
          {restored && <p className="tk-count">{m.editor.restored}</p>}
        </>
      )}

      {error && <p className="tk-error">{error}</p>}
      <span hidden>{locale}</span>
    </section>
  );
}

/** The fields whose change needs a reboot to take effect. */
const bootPropIds = new Set(
  IDENTITY_FIELDS.filter((f) => f.kind === "boot-prop").map((f) => f.id),
);
