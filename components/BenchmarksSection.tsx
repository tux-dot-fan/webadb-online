"use client";

/**
 * Built-in benchmark launcher for the Terminal sidebar's Scripts tab.
 *
 * Clicking a benchmark opens a small configuration dialog. On confirm the
 * required Android arm64 binary is fetched from /benchmarks/ (same origin),
 * pushed to /data/local/tmp/webadb/bench, chmod +x'd, and then the command
 * is injected into the active PTY so the user sees the live output.
 */

import { useEffect, useState } from "react";
import type { AdbClient } from "@/lib/adb-client";
import {
  BENCHMARKS,
  BENCH_DIR,
  type BenchmarkDef,
  type BenchmarkField,
} from "@/lib/benchmarks";
import { useI18n } from "@/lib/i18n/provider";
import { benchText } from "@/lib/benchmark-i18n";

interface Props {
  adb: AdbClient;
  onRunCommand: (cmd: string) => void;
}

export function BenchmarksSection({ adb, onRunCommand }: Props) {
  const { t } = useI18n();
  const [active, setActive] = useState<BenchmarkDef | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function openBenchmark(def: BenchmarkDef) {
    const defaults: Record<string, string> = {};
    for (const f of def.fields) defaults[f.key] = f.defaultValue;
    setValues(defaults);
    setActive(def);
    setStatus(null);
    setError(null);
  }

  async function runBenchmark() {
    if (!active || busy) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      await adb.shellMkdirP(BENCH_DIR);
      for (const bin of active.binaries) {
        const remote = `${BENCH_DIR}/${bin.file}`;
        const exists = await adb.shellExists(remote);
        if (exists) {
          setStatus(t("Using cached {0}", { 0: bin.file }));
          continue;
        }
        setStatus(t("Downloading {0}…", { 0: bin.file }));
        const res = await fetch(`/benchmarks/${encodeURIComponent(bin.file)}`);
        if (!res.ok) {
          throw new Error(
            t("Could not download {0} (HTTP {1})", {
              0: bin.file,
              1: String(res.status),
            }),
          );
        }
        const bytes = new Uint8Array(await res.arrayBuffer());
        await adb.pushBytes(remote, bytes);
        await adb.shellChmod(remote, "0755");
      }
      const cmd = active.buildCommand(values);
      onRunCommand(cmd);
      setActive(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(t("Benchmark failed to start: {0}", { 0: msg }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bench-section">
      <div className="bench-section-head">
        <span className="bench-section-title">{t("Benchmarks")}</span>
        <span className="bench-section-hint">
          {t("Downloaded to {0} and run in the current terminal.", { 0: BENCH_DIR })}
        </span>
      </div>
      <ul className="bench-list">
        {BENCHMARKS.map((b) => (
          <li key={b.id}>
            <button
              type="button"
              className="bench-item"
              onClick={() => openBenchmark(b)}
              aria-label={`${benchText(b.title, t)} — ${benchText(b.description, t)}`}
            >
              <span className="bench-icon" aria-hidden="true">{b.icon}</span>
              <span className="bench-main">
                <span className="bench-title-row">
                  <span className="bench-title">{benchText(b.title, t)}</span>
                  <span className="bench-tag">{b.tag}</span>
                </span>
                <span className="bench-desc">{benchText(b.description, t)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {active && (
        <BenchmarkDialog
          def={active}
          values={values}
          onChange={(key, value) =>
            setValues((prev) => ({ ...prev, [key]: value }))
          }
          onClose={() => {
            if (!busy) setActive(null);
          }}
          onRun={() => void runBenchmark()}
          busy={busy}
          status={status}
          error={error}
        />
      )}
    </div>
  );
}

interface DialogProps {
  def: BenchmarkDef;
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  onClose: () => void;
  onRun: () => void;
  busy: boolean;
  status: string | null;
  error: string | null;
}

function BenchmarkDialog({
  def,
  values,
  onChange,
  onClose,
  onRun,
  busy,
  status,
  error,
}: DialogProps) {
  const { t } = useI18n();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [busy, onClose]);

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={benchText(def.title, t)}
    >
      <div className="modal-window bench-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-titlebar">
          <span className="modal-title-icon" aria-hidden="true">{def.icon}</span>
          <span className="modal-title">{benchText(def.title, t)}</span>
          <button
            type="button"
            className="window-ctrl window-ctrl-close modal-close"
            onClick={onClose}
            disabled={busy}
            aria-label={t("Close")}
          />
        </div>

        <div className="bench-dialog-body">
          <p className="bench-dialog-desc">{benchText(def.description, t)}</p>
          <div className="bench-dialog-tool">
            <span className="bench-tag">{def.tag}</span>
            <span>{t("Tool: {0}", { 0: def.tool })}</span>
          </div>

          {def.fields.length > 0 && (
            <div className="bench-fields">
              {def.fields.map((field) => (
                <BenchmarkFieldRow
                  key={field.key}
                  field={field}
                  value={values[field.key] ?? field.defaultValue}
                  onChange={(v) => onChange(field.key, v)}
                  disabled={busy}
                />
              ))}
            </div>
          )}

          {def.id === "npu-sysmon" && (
            <p className="bench-dialog-note">
              {t("sysMonApp is part of the Qualcomm Hexagon SDK and is not redistributed here. If it is missing, upload it to {0}/sysMonApp from the SDK's tools/utils/sysmon folder.", { 0: BENCH_DIR })}
            </p>
          )}

          {status && <div className="bench-dialog-status">{status}</div>}
          {error && <div className="bench-dialog-error">{error}</div>}
        </div>

        <div className="modal-foot">
          <button className="ghost" onClick={onClose} disabled={busy}>
            {t("Cancel")}
          </button>
          <button className="primary" onClick={onRun} disabled={busy}>
            {busy
              ? t("Preparing…")
              : def.binaries.length > 0
                ? t("Download & run")
                : t("Run")}
          </button>
        </div>
      </div>
    </div>
  );
}

function BenchmarkFieldRow({
  field,
  value,
  onChange,
  disabled,
}: {
  field: BenchmarkField;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const { t } = useI18n();
  const id = `bench-field-${field.key}`;
  return (
    <label className="bench-field" htmlFor={id}>
      <span className="bench-field-label">{benchText(field.label, t)}</span>
      {field.type === "select" ? (
        <select
          id={id}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        >
          {field.options?.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {benchText(opt.label, t)}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type={field.type === "number" ? "number" : "text"}
          value={value}
          min={field.min}
          max={field.max}
          step={field.step}
          disabled={disabled}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {field.hint && <span className="bench-field-hint">{benchText(field.hint, t)}</span>}
    </label>
  );
}
