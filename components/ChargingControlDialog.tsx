"use client";

/**
 * Charging-control dialog for the System Monitor power card.
 *
 * A charger adds current to the battery rail, so a power reading taken
 * while charging is not the device's own discharge draw. This dialog
 * probes the rooted vendor charging switch, explains what it will write,
 * and exposes the current state. Root (or adb root mode) is required; the
 * UI never attempts to elevate itself with a password prompt.
 */

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { AdbClient, BatteryReading } from "@/lib/adb-client";
import {
  chargingDeviceLabel,
  chargingNodeWriteValue,
  describeChipset,
  type ChargingProbe,
} from "@/lib/charging-control";
import { useI18n } from "@/lib/i18n/provider";

interface Props {
  adb: AdbClient;
  battery: BatteryReading | null;
  onClose(): void;
  /** Called after every probe so the power card's button can track state. */
  onProbe?(probe: ChargingProbe): void;
}

function shellQuote(s: string): string {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

/** Keep simple numeric values bare; quote command-style MCA values. */
function echoArg(s: string): string {
  return /^[A-Za-z0-9_./:-]+$/.test(s) ? s : shellQuote(s);
}

export function ChargingControlDialog({ adb, battery, onClose, onProbe }: Props) {
  const { t } = useI18n();
  const [probe, setProbe] = useState<ChargingProbe | null>(null);
  const [batteryNow, setBatteryNow] = useState<BatteryReading | null>(battery);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(
    async (initial: boolean) => {
      if (initial) setLoading(true);
      else setRefreshing(true);
      setError(null);
      try {
        const [next, bat] = await Promise.all([
          adb.probeChargingControl(),
          adb.readBattery().catch(() => null),
        ]);
        setProbe(next);
        onProbe?.(next);
        setSelectedId((prev) =>
          prev && next.candidates.some((c) => c.id === prev)
            ? prev
            : (next.selected?.id ?? next.candidates[0]?.id ?? null),
        );
        if (bat) setBatteryNow(bat);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [adb, onProbe],
  );

  useEffect(() => {
    void refresh(true);
  }, [refresh]);

  const selected =
    probe?.candidates.find((c) => c.id === selectedId) ??
    probe?.selected ??
    probe?.candidates[0] ??
    null;

  const isRoot = probe?.device.uid === 0;
  const canWrite = !!probe && !!selected && isRoot && selected.writable;
  // With no readable value, default to the useful action: stop charging.
  const targetEnable = selected?.enabled === false;
  const actionLabel = targetEnable ? t("Resume charging") : t("Pause charging");
  const directCommand = selected
    ? `echo ${echoArg(chargingNodeWriteValue(selected, targetEnable, selected.value))} > ${selected.path}`
    : "";
  const displayCommand = selected
    ? isRoot
      ? directCommand
      : `su -c ${shellQuote(directCommand)}`
    : "";

  const batteryPct = batteryNow?.capacity ?? battery?.capacity ?? null;
  const batteryStatus = batteryNow?.status ?? battery?.status ?? "";
  const switchState =
    !selected
      ? t("No switch found")
      : selected.enabled === true
        ? t("Charging enabled")
        : selected.enabled === false
          ? t("Charging paused")
          : t("Unknown value");

  async function toggle() {
    if (!selected || !canWrite) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const readBack = await adb.writeChargingNode(selected, targetEnable);
      setNotice(
        targetEnable
          ? t("Charging resumed. {0} now reads {1}.", {
              0: selected.label,
              1: readBack || selected.onValue,
            })
          : t("Charging paused. {0} now reads {1}.", {
              0: selected.label,
              1: readBack || selected.offValue,
            }),
      );
      await refresh(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function copyCommand() {
    if (!displayCommand) return;
    try {
      await navigator.clipboard.writeText(displayCommand);
      setNotice(t("Command copied."));
    } catch {
      window.prompt(t("Copy command:"), displayCommand);
    }
  }

  const dialog = (
    <div className="modal-backdrop charging-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-window sm-charging"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sm-charging-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-titlebar">
          <span className="modal-title-icon" aria-hidden="true">🔌</span>
          <span id="sm-charging-title" className="modal-title">
            {t("Charging control")}
          </span>
          <button
            type="button"
            className="window-ctrl window-ctrl-close modal-close"
            onClick={onClose}
            title={t("Close")}
            aria-label={t("Close")}
          >
            <svg width="10" height="10" viewBox="0 0 10 10">
              <line x1="0" y1="0" x2="10" y2="10" stroke="currentColor" strokeWidth="1.2" />
              <line x1="10" y1="0" x2="0" y2="10" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </button>
        </div>

        <div className="modal-body charging-body">
          <div className="charging-warning">
            <span className="charging-warning-icon" aria-hidden="true">⚡</span>
            <div>
              <strong>{t("Charging skews power measurements")}</strong>
              <p>
                {t("While charging, the power reading includes current going into the battery, so it does not show the device's own draw. Pause charging, wait a few seconds, then watch the curve settle before you trust the number.")}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="charging-loading">{t("Checking charging switches…")}</div>
          ) : !probe ? (
            <div className="charging-empty">
              {error || t("Could not read charging information from this device.")}
            </div>
          ) : (
            <>
              <section className="charging-card charging-device-card">
                <div className="charging-card-head">
                  <div>
                    <div className="charging-device-name">
                      {chargingDeviceLabel(probe.device)}
                    </div>
                    <div className="charging-device-sub">
                      {describeChipset(probe.device)}
                    </div>
                  </div>
                  <span className={`charging-badge ${isRoot ? "is-ok" : "is-warn"}`}>
                    {isRoot ? t("Root") : t("No root")}
                  </span>
                </div>
                <dl className="charging-meta">
                  <div>
                    <dt>{t("Platform")}</dt>
                    <dd>{describeChipset(probe.device)}</dd>
                  </div>
                  <div>
                    <dt>{t("Android")}</dt>
                    <dd>
                      {probe.device.release || "—"}
                      {probe.device.sdk ? ` · SDK ${probe.device.sdk}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("Device")}</dt>
                    <dd>{probe.device.device || "—"}</dd>
                  </div>
                  <div>
                    <dt>{t("Access")}</dt>
                    <dd>
                      uid {probe.device.uid}
                      {probe.device.su ? ` · su ${probe.device.su}` : ""}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="charging-card charging-state-card">
                <div className="charging-state-row">
                  <span className="charging-state-label">{t("Battery")}</span>
                  <span className="charging-state-value">
                    {batteryPct !== null ? `${batteryPct}%` : "—"}
                    {batteryStatus ? ` · ${batteryStatus}` : ""}
                  </span>
                </div>
                <div className="charging-state-row">
                  <span className="charging-state-label">{t("Charging switch")}</span>
                  <span className="charging-state-value">
                    {selected ? (
                      <>
                        <code>{selected.label}</code> ={" "}
                        <code>{selected.value || "—"}</code>
                      </>
                    ) : (
                      t("No switch found")
                    )}
                    <span
                      className={
                        "charging-badge " +
                        (selected?.enabled === false
                          ? "is-paused"
                          : selected?.enabled === true
                            ? "is-ok"
                            : "is-warn")
                      }
                    >
                      {switchState}
                    </span>
                  </span>
                </div>
              </section>

              <section className="charging-methods">
                <div className="charging-section-title">{t("Detected charging switches")}</div>
                {probe.candidates.length === 0 ? (
                  <p className="charging-empty-note">
                    {t("No known charging switch exists on this device. It may need a vendor kernel module, or the ROM restricts sysfs access.")}
                  </p>
                ) : (
                  probe.candidates.map((node) => {
                    const active = selected?.id === node.id;
                    const recommended = probe.selected?.id === node.id;
                    return (
                      <label
                        key={node.id}
                        className={`charging-method${active ? " is-active" : ""}`}
                      >
                        <input
                          type="radio"
                          name="charging-switch"
                          checked={active}
                          onChange={() => {
                            setSelectedId(node.id);
                            setNotice(null);
                            setError(null);
                          }}
                        />
                        <div className="charging-method-main">
                          <div className="charging-method-top">
                            <code>{node.label}</code>
                            {recommended && (
                              <span className="charging-badge is-ok">{t("Recommended")}</span>
                            )}
                            {!node.writable && (
                              <span className="charging-badge is-warn">{t("Read-only")}</span>
                            )}
                          </div>
                          <div className="charging-method-path">{node.path}</div>
                          <div className="charging-method-value">
                            {t("Value")}: <code>{node.value || "—"}</code>
                          </div>
                          {node.note && <div className="charging-method-note">{node.note}</div>}
                        </div>
                      </label>
                    );
                  })
                )}
              </section>

              {probe.xmPowerNodes.length > 0 && (
                <details className="charging-xm">
                  <summary>
                    Xiaomi MCA · <code>/sys/class/xm_power/charger/charge_interface/</code>
                  </summary>
                  <div className="charging-xm-list">
                    {probe.xmPowerNodes.map((node) => (
                      <div className="charging-xm-row" key={node.name}>
                        <code>{node.name}</code>
                        <span className="charging-xm-value">{node.value || "—"}</span>
                        {!node.writable && (
                          <span className="charging-badge is-warn">{t("Read-only")}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </details>
              )}

              <section className="charging-command-card">
                <div className="charging-command-head">
                  <span>{t("Command")}</span>
                  <button
                    type="button"
                    className="ghost tiny"
                    onClick={() => void copyCommand()}
                    disabled={!displayCommand}
                  >
                    {t("Copy")}
                  </button>
                </div>
                <code>{displayCommand || "—"}</code>
              </section>

              {!isRoot && (
                <div className="charging-note charging-note-warn">
                  {t("Writing this switch needs root. Current uid is {0}. Turn on root / adb root, or copy the su command above and run it on the device.", {
                    0: String(probe.device.uid),
                  })}
                </div>
              )}
              {isRoot && selected && !selected.writable && (
                <div className="charging-note charging-note-warn">
                  {t("This node is read-only even for root. Try another detected switch, or the device may block writes from this kernel.")}
                </div>
              )}

              {notice && <div className="charging-note charging-note-ok">{notice}</div>}
              {error && probe && (
                <div className="charging-note charging-note-error">{error}</div>
              )}
            </>
          )}
        </div>

        <div className="modal-foot charging-foot">
          <button
            type="button"
            className="ghost"
            onClick={() => void refresh(false)}
            disabled={refreshing || busy}
          >
            {refreshing ? t("Checking…") : t("Refresh")}
          </button>
          <span style={{ flex: 1 }} />
          <button type="button" className="ghost" onClick={onClose} disabled={busy}>
            {t("Close")}
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => void toggle()}
            disabled={!canWrite || busy || loading}
            title={
              !isRoot
                ? t("Root access is required")
                : !selected?.writable
                  ? t("This switch is read-only")
                  : undefined
            }
          >
            {busy ? t("Writing…") : actionLabel}
          </button>
        </div>
      </div>
    </div>
  );

  // The window subtree is its own stacking context; without a portal the
  // floating dock (z-index 9999) paints above the dialog and covers its
  // footer. Render at body level so the modal is genuinely topmost.
  return typeof document === "undefined" ? dialog : createPortal(dialog, document.body);
}
