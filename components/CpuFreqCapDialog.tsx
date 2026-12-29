"use client";

/**
 * Per-core CPU frequency ceiling dialog for the System Monitor app.
 *
 * Reads each core's scaling_max_freq ceiling and frequency table, and
 * lets the user pin a lower ceiling per core (writing sysfs, which needs
 * root / root mode). Selecting the hardware max clears the cap.
 */

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { AdbClient, CpuFreqLimit } from "@/lib/adb-client";
import { useI18n } from "@/lib/i18n/provider";

interface Props {
  adb: AdbClient;
  onClose(): void;
}

function fmtMhz(khz: number): string {
  return `${Math.round(khz / 1000)} MHz`;
}

export function CpuFreqCapDialog({ adb, onClose }: Props) {
  const { t } = useI18n();
  const [limits, setLimits] = useState<CpuFreqLimit[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyCore, setBusyCore] = useState<number | "all" | null>(null);
  const [root, setRoot] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    async (initial: boolean) => {
      if (initial) setLoading(true);
      else setRefreshing(true);
      setError(null);
      try {
        const [rows, isRoot] = await Promise.all([
          adb.getCpuFreqLimits(),
          adb.isRootShell(),
        ]);
        setLimits(rows);
        setRoot(isRoot);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [adb],
  );

  useEffect(() => {
    void load(true);
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && busyCore === null) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busyCore, onClose]);

  const applyLimit = async (core: number, khz: number) => {
    setBusyCore(core);
    setError(null);
    setNotice(null);
    try {
      await adb.setCpuMaxFrequency(core, khz);
      const rows = await adb.getCpuFreqLimits();
      setLimits(rows);
      const row = rows.find((r) => r.core === core);
      if (row) {
        setNotice(
          row.capKhz < row.maxKhz
            ? `CPU${core} · ${fmtMhz(row.capKhz)}`
            : `CPU${core} · ${fmtMhz(row.maxKhz)}`,
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyCore(null);
    }
  };

  const restoreAll = async () => {
    if (!limits) return;
    const locked = limits.filter((r) => r.capKhz < r.maxKhz);
    if (locked.length === 0) return;
    setBusyCore("all");
    setError(null);
    setNotice(null);
    try {
      for (const row of locked) {
        await adb.setCpuMaxFrequency(row.core, row.maxKhz);
      }
      setLimits(await adb.getCpuFreqLimits());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyCore(null);
    }
  };

  const lockedCount = limits?.filter((r) => r.capKhz < r.maxKhz).length ?? 0;
  const busy = busyCore !== null;

  return createPortal(
    <div
      className="modal-backdrop cpucap-backdrop"
      role="presentation"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="modal-window sm-cpucap"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sm-cpucap-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-titlebar">
          <span className="modal-title-icon" aria-hidden="true">🔒</span>
          <span id="sm-cpucap-title" className="modal-title">
            {t("CPU frequency limits")}
          </span>
          <button
            type="button"
            className="window-ctrl window-ctrl-close modal-close"
            onClick={onClose}
            aria-label={t("Close")}
            disabled={busy}
          />
        </div>

        <div className="modal-body cpucap-body">
          <p className="cpucap-hint">
            {t("Select a maximum frequency for each core. Root access is required (enable root mode in the top bar).")}
          </p>
          {root === false && (
            <div className="cpucap-note cpucap-note-warn">
              {t("Root access is required")}
            </div>
          )}

          {loading ? (
            <div className="cpucap-loading">{t("Checking…")}</div>
          ) : !limits || limits.length === 0 ? (
            <div className="cpucap-empty">
              {error || t("Not available on this device — the cpufreq nodes are not readable.")}
            </div>
          ) : (
            <div className="cpucap-list">
              {limits.map((row) => {
                const locked = row.capKhz < row.maxKhz;
                const rowBusy = busyCore === row.core || busyCore === "all";
                return (
                  <div
                    key={row.core}
                    className={"cpucap-row" + (locked ? " is-locked" : "")}
                  >
                    <div className="cpucap-core">
                      <span className="cpucap-core-name">CPU{row.core}</span>
                      {locked && (
                        <span className="cpucap-lock" title={t("Locked")}>
                          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="5" y="11" width="14" height="9" rx="2" />
                            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                          </svg>
                        </span>
                      )}
                    </div>
                    <div className="cpucap-meta">
                      <span>
                        {t("Current")}: {fmtMhz(row.curKhz)}
                      </span>
                      <span>
                        {t("Max")}: {fmtMhz(row.maxKhz)}
                      </span>
                    </div>
                    <select
                      className="cpucap-select"
                      value={row.capKhz}
                      disabled={busy}
                      aria-label={`CPU${row.core} ${t("Max")}`}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        if (Number.isFinite(next)) void applyLimit(row.core, next);
                      }}
                    >
                      {[...row.availableKhz].reverse().map((khz) => (
                        <option key={khz} value={khz}>
                          {fmtMhz(khz)}
                        </option>
                      ))}
                    </select>
                    <span className="cpucap-row-busy" aria-hidden="true">
                      {rowBusy ? "…" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {notice && <div className="cpucap-note cpucap-note-ok">{notice}</div>}
          {error && limits && limits.length > 0 && (
            <div className="cpucap-note cpucap-note-error">{error}</div>
          )}
        </div>

        <div className="modal-foot">
          <button
            type="button"
            className="ghost"
            onClick={() => void load(false)}
            disabled={refreshing || busy}
          >
            {refreshing ? t("Checking…") : t("Refresh")}
          </button>
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className="ghost"
            onClick={() => void restoreAll()}
            disabled={busy || loading || lockedCount === 0}
          >
            {t("Restore all")}
          </button>
          <button type="button" className="primary" onClick={onClose} disabled={busy}>
            {t("Close")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
