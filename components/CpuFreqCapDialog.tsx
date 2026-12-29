"use client";

/**
 * Per-core CPU frequency dialog for the System Monitor app.
 *
 * Two locking modes per core:
 *   - Max limit: lowers scaling_max_freq; the governor may still scale
 *     below the ceiling.
 *   - Pin frequency: sets scaling_min_freq = scaling_max_freq so the
 *     core is forced to stay at exactly that frequency.
 *
 * Writing sysfs needs root / root mode. Unlock restores the hardware
 * min/max; Restore all unlocks every limited core.
 */

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { AdbClient, CpuFreqLimit } from "@/lib/adb-client";
import { useI18n } from "@/lib/i18n/provider";

interface Props {
  adb: AdbClient;
  onClose(): void;
}

type LockMode = "cap" | "pin";

interface Draft {
  mode: LockMode;
  khz: number;
}

function fmtMhz(khz: number): string {
  return `${Math.round(khz / 1000)} MHz`;
}

function isPinned(row: CpuFreqLimit): boolean {
  if (row.minKhz !== row.capKhz) return false;
  return row.capKhz < row.maxKhz || row.minKhz > row.hwMinKhz;
}

function isLocked(row: CpuFreqLimit): boolean {
  return isPinned(row) || row.capKhz < row.maxKhz;
}

function draftFromRow(row: CpuFreqLimit): Draft {
  return {
    mode: isPinned(row) ? "pin" : "cap",
    khz: row.capKhz,
  };
}

export function CpuFreqCapDialog({ adb, onClose }: Props) {
  const { t } = useI18n();
  const [limits, setLimits] = useState<CpuFreqLimit[] | null>(null);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyCore, setBusyCore] = useState<number | "all" | null>(null);
  const [root, setRoot] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const syncDrafts = useCallback((rows: CpuFreqLimit[]) => {
    const next: Record<number, Draft> = {};
    for (const row of rows) next[row.core] = draftFromRow(row);
    setDrafts(next);
  }, []);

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
        syncDrafts(rows);
        setRoot(isRoot);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [adb, syncDrafts],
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

  const reloadOne = async (core: number) => {
    const rows = await adb.getCpuFreqLimits();
    setLimits(rows);
    const row = rows.find((r) => r.core === core);
    if (row) {
      setDrafts((prev) => ({ ...prev, [core]: draftFromRow(row) }));
    }
  };

  const applyDraft = async (row: CpuFreqLimit) => {
    const draft = drafts[row.core] ?? draftFromRow(row);
    setBusyCore(row.core);
    setError(null);
    setNotice(null);
    try {
      if (draft.mode === "pin") {
        await adb.pinCpuFrequency(row.core, draft.khz);
      } else {
        await adb.setCpuMaxFrequency(row.core, draft.khz);
      }
      await reloadOne(row.core);
      setNotice(
        draft.mode === "pin"
          ? `CPU${row.core} · ${t("Pinned")} ${fmtMhz(draft.khz)}`
          : `CPU${row.core} · ${t("Max limit")} ${fmtMhz(draft.khz)}`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyCore(null);
    }
  };

  const unlockOne = async (row: CpuFreqLimit) => {
    setBusyCore(row.core);
    setError(null);
    setNotice(null);
    try {
      await adb.unlockCpuFrequency(row.core);
      await reloadOne(row.core);
      setNotice(`CPU${row.core} · ${t("Unlocked")}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyCore(null);
    }
  };

  const restoreAll = async () => {
    if (!limits) return;
    const locked = limits.filter(isLocked);
    if (locked.length === 0) return;
    setBusyCore("all");
    setError(null);
    setNotice(null);
    try {
      for (const row of locked) {
        await adb.unlockCpuFrequency(row.core);
      }
      const rows = await adb.getCpuFreqLimits();
      setLimits(rows);
      syncDrafts(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyCore(null);
    }
  };

  const lockedCount = limits?.filter(isLocked).length ?? 0;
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
            {t("Limit each core with Max limit (the governor may still scale below it) or Pin frequency (the core stays at that frequency). Root access is required — enable root mode in the top bar.")}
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
                const draft = drafts[row.core] ?? draftFromRow(row);
                const pinned = isPinned(row);
                const locked = isLocked(row);
                const rowBusy = busyCore === row.core || busyCore === "all";
                const currentMode: LockMode = pinned ? "pin" : "cap";
                const dirty =
                  draft.mode !== currentMode || draft.khz !== row.capKhz;
                const statusLabel = pinned
                  ? t("Pinned")
                  : row.capKhz < row.maxKhz
                    ? t("Max limited")
                    : t("Unlocked");
                return (
                  <div
                    key={row.core}
                    className={"cpucap-row cpucap-card" + (locked ? " is-locked" : "")}
                  >
                    <div className="cpucap-card-head">
                      <span className="cpucap-core-name">CPU{row.core}</span>
                      <span
                        className={
                          "cpucap-status" +
                          (pinned ? " is-pin" : locked ? " is-cap" : "")
                        }
                        title={locked ? t("Locked") : t("Unlocked")}
                      >
                        {statusLabel}
                      </span>
                      <span className="cpucap-card-spacer" />
                      <span className="cpucap-meta">
                        <span>
                          {t("Current")}: {fmtMhz(row.curKhz)}
                        </span>
                        <span>
                          {t("Max")}: {fmtMhz(row.maxKhz)}
                        </span>
                      </span>
                    </div>

                    <div className="cpucap-controls">
                      <div
                        className="cpucap-mode"
                        role="group"
                        aria-label={`CPU${row.core} ${t("Mode")}`}
                      >
                        <button
                          type="button"
                          className={"cpucap-mode-btn" + (draft.mode === "cap" ? " active" : "")}
                          aria-pressed={draft.mode === "cap"}
                          disabled={busy}
                          onClick={() =>
                            setDrafts((prev) => ({
                              ...prev,
                              [row.core]: { ...draft, mode: "cap" },
                            }))
                          }
                          title={t("Max limit")}
                        >
                          {t("Max limit")}
                        </button>
                        <button
                          type="button"
                          className={"cpucap-mode-btn" + (draft.mode === "pin" ? " active" : "")}
                          aria-pressed={draft.mode === "pin"}
                          disabled={busy}
                          onClick={() =>
                            setDrafts((prev) => ({
                              ...prev,
                              [row.core]: { ...draft, mode: "pin" },
                            }))
                          }
                          title={t("Pin frequency")}
                        >
                          {t("Pin frequency")}
                        </button>
                      </div>
                      <select
                        className="cpucap-select"
                        value={draft.khz}
                        disabled={busy}
                        aria-label={`CPU${row.core} ${t("Max")}`}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          if (!Number.isFinite(next)) return;
                          setDrafts((prev) => ({
                            ...prev,
                            [row.core]: { ...draft, khz: next },
                          }));
                        }}
                      >
                        {row.availableKhz.map((khz) => (
                          <option key={khz} value={khz}>
                            {fmtMhz(khz)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="primary tiny cpucap-apply"
                        disabled={busy || !dirty}
                        onClick={() => void applyDraft(row)}
                      >
                        {rowBusy ? "…" : t("Apply")}
                      </button>
                      <button
                        type="button"
                        className="ghost tiny"
                        disabled={busy || !locked}
                        onClick={() => void unlockOne(row)}
                        title={t("Unlock")}
                      >
                        {t("Unlock")}
                      </button>
                    </div>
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
