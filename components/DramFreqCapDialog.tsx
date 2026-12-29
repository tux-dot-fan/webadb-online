"use client";

/**
 * DRAM devfreq frequency dialog for the System Monitor app.
 *
 * Mirrors the CPU frequency dialog: Max limit lowers the devfreq
 * max_freq ceiling, Pin frequency sets min_freq = max_freq. Unlock
 * restores the lowest/highest available devfreq frequencies.
 */

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { AdbClient, DramFreqInfo } from "@/lib/adb-client";
import { useI18n } from "@/lib/i18n/provider";

interface Props {
  adb: AdbClient;
  onClose(): void;
}

type LockMode = "cap" | "pin";

function fmtMhz(hz: number): string {
  return `${Math.round(hz / 1_000_000)} MHz`;
}

function isPinned(info: DramFreqInfo): boolean {
  if (info.minHz !== info.maxHz) return false;
  return info.maxHz < info.hwMaxHz || info.minHz > info.hwMinHz;
}

function isLocked(info: DramFreqInfo): boolean {
  return isPinned(info) || info.maxHz < info.hwMaxHz;
}

export function DramFreqCapDialog({ adb, onClose }: Props) {
  const { t } = useI18n();
  const [info, setInfo] = useState<DramFreqInfo | null>(null);
  const [mode, setMode] = useState<LockMode>("cap");
  const [target, setTarget] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [root, setRoot] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const adopt = useCallback((next: DramFreqInfo | null) => {
    setInfo(next);
    if (next) {
      setMode(isPinned(next) ? "pin" : "cap");
      setTarget(next.maxHz);
    }
  }, []);

  const load = useCallback(
    async (initial: boolean) => {
      if (initial) setLoading(true);
      else setRefreshing(true);
      setError(null);
      try {
        const [next, isRoot] = await Promise.all([
          adb.getDramFreqInfo(),
          adb.isRootShell(),
        ]);
        adopt(next);
        setRoot(isRoot);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [adb, adopt],
  );

  useEffect(() => {
    void load(true);
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const reload = async () => {
    const next = await adb.getDramFreqInfo();
    adopt(next);
    return next;
  };

  const apply = async () => {
    if (!info) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "pin") {
        await adb.pinDramFrequency(info.path, target);
      } else {
        await adb.setDramMaxFrequency(info.path, target);
      }
      await reload();
      setNotice(
        mode === "pin"
          ? `${t("Pinned")} · ${fmtMhz(target)}`
          : `${t("Max limit")} · ${fmtMhz(target)}`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const unlock = async () => {
    if (!info) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adb.unlockDramFrequency(info.path);
      await reload();
      setNotice(t("Unlocked"));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const pinned = info ? isPinned(info) : false;
  const locked = info ? isLocked(info) : false;
  const currentMode: LockMode = pinned ? "pin" : "cap";
  const dirty = !!info && (mode !== currentMode || target !== info.maxHz);
  const statusLabel = pinned
    ? t("Pinned")
    : info && info.maxHz < info.hwMaxHz
      ? t("Max limited")
      : t("Unlocked");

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
        aria-labelledby="sm-dramfreq-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-titlebar">
          <span className="modal-title-icon" aria-hidden="true">🧠</span>
          <span id="sm-dramfreq-title" className="modal-title">
            {t("DRAM frequency limits")}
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
            {t("Limit DRAM with Max limit (the bus may still scale below it) or Pin frequency (the bus stays at that frequency). Root access is required — enable root mode in the top bar.")}
          </p>
          {root === false && (
            <div className="cpucap-note cpucap-note-warn">
              {t("Root access is required")}
            </div>
          )}

          {loading ? (
            <div className="cpucap-loading">{t("Checking…")}</div>
          ) : !info ? (
            <div className="cpucap-empty">
              {error || t("Not available on this device — no DRAM devfreq node was found.")}
            </div>
          ) : (
            <div className="cpucap-list">
              <div className={"cpucap-row cpucap-card" + (locked ? " is-locked" : "")}>
                <div className="cpucap-card-head">
                  <span className="cpucap-core-name">{t("DRAM frequency")}</span>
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
                      {t("Current")}: {fmtMhz(info.curHz)}
                    </span>
                    <span>
                      {t("Max")}: {fmtMhz(info.hwMaxHz)}
                    </span>
                  </span>
                </div>

                <div className="cpucap-controls">
                  <div
                    className="cpucap-mode"
                    role="group"
                    aria-label={`${t("DRAM frequency")} ${t("Mode")}`}
                  >
                    <button
                      type="button"
                      className={"cpucap-mode-btn" + (mode === "cap" ? " active" : "")}
                      aria-pressed={mode === "cap"}
                      disabled={busy}
                      onClick={() => setMode("cap")}
                      title={t("Max limit")}
                    >
                      {t("Max limit")}
                    </button>
                    <button
                      type="button"
                      className={"cpucap-mode-btn" + (mode === "pin" ? " active" : "")}
                      aria-pressed={mode === "pin"}
                      disabled={busy}
                      onClick={() => setMode("pin")}
                      title={t("Pin frequency")}
                    >
                      {t("Pin frequency")}
                    </button>
                  </div>
                  <select
                    className="cpucap-select"
                    value={target}
                    disabled={busy}
                    aria-label={`${t("DRAM frequency")} ${t("Max")}`}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      if (Number.isFinite(next)) setTarget(next);
                    }}
                  >
                    {info.availableHz.map((hz) => (
                      <option key={hz} value={hz}>
                        {fmtMhz(hz)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="primary tiny cpucap-apply"
                    disabled={busy || !dirty}
                    onClick={() => void apply()}
                  >
                    {busy ? "…" : t("Apply")}
                  </button>
                  <button
                    type="button"
                    className="ghost tiny"
                    disabled={busy || !locked}
                    onClick={() => void unlock()}
                    title={t("Unlock")}
                  >
                    {t("Unlock")}
                  </button>
                </div>
                {info.name && (
                  <div className="cpucap-node">
                    <code>{info.path}</code>
                  </div>
                )}
              </div>
            </div>
          )}

          {notice && <div className="cpucap-note cpucap-note-ok">{notice}</div>}
          {error && info && (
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
          <button type="button" className="primary" onClick={onClose} disabled={busy}>
            {t("Close")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
