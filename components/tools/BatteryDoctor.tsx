"use client";

/**
 * The battery doctor.
 *
 * Four things, in increasing order of how much the phone has to
 * cooperate:
 *
 * 1. **The battery's own numbers** — `dumpsys battery`. Cheap, needs
 *    nothing, and is always right.
 * 2. **The wear** — the cycle count and the design capacity, which
 *    live in the power supply class. Root.
 * 3. **The fake low battery** — `dumpsys battery set level`, which
 *    makes the phone *say* it is nearly empty. No root, but it is a
 *    lie the whole system believes, so it has to be undone.
 * 4. **The charge ceiling** — the kernel's charge-control module.
 *    Root, and only on the phones whose maker shipped it.
 */

import { useCallback, useEffect, useState } from "react";

import {
  getAdbClient,
  NoDeviceSelectedError,
  type ConnectionState,
} from "@/lib/adb-client";
import type { Locale } from "@/lib/i18n/locales";
import type { ToolsMessages } from "@/lib/tools/messages";
import {
  BATTERY_PATHS,
  batteryRestoreCommands,
  chargeLimitCommands,
  cycleCountCommand,
  healthLabel,
  isMissingFileError,
  isPermissionError,
  lowBatteryCommands,
  parseBatteryDump,
  parseChargeLimit,
  parsePowerRanking,
  stateOfHealth,
  statusLabel,
  type BatteryInfo,
  type PowerEntry,
} from "@/lib/tools/battery";
import { trackToolEvent } from "@/lib/tools/posthog";

export interface BatteryDoctorProps {
  locale: Locale;
  messages: ToolsMessages["battery"];
  common: ToolsMessages["common"];
}

export function BatteryDoctor({ locale, messages: m }: BatteryDoctorProps) {
  const [state, setState] = useState<ConnectionState>({ kind: "disconnected" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [battery, setBattery] = useState<BatteryInfo | null>(null);
  const [cycleCount, setCycleCount] = useState<number | null>(null);
  const [chargeFull, setChargeFull] = useState<number | null>(null);
  const [chargeFullDesign, setChargeFullDesign] = useState<number | null>(null);
  const [sysfsFailed, setSysfsFailed] = useState(false);

  const [ranking, setRanking] = useState<PowerEntry[]>([]);
  const [rankingRead, setRankingRead] = useState(false);

  const [fakeLevel, setFakeLevel] = useState("10");
  const [limit, setLimit] = useState("80");
  const [limitSupported, setLimitSupported] = useState<boolean | null>(null);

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

  /** Read the battery's own numbers, and the ones that need root. */
  const read = useCallback(async () => {
    setBusy("read");
    setError(null);
    setNotice(null);
    const client = getAdbClient();
    try {
      const dump = await client.shellExec(["dumpsys", "battery"]);
      setBattery(parseBatteryDump(dump));

      // The power supply class needs root; a refusal is an answer.
      try {
        const cycles = await client.shellExec(cycleCountCommand());
        setCycleCount(Number(cycles.trim()));
        const full = await client.shellExec(["cat", BATTERY_PATHS.chargeFull]);
        setChargeFull(Number(full.trim()));
        const design = await client.shellExec(["cat", BATTERY_PATHS.chargeFullDesign]);
        setChargeFullDesign(Number(design.trim()));
        setSysfsFailed(false);
      } catch (e) {
        setSysfsFailed(true);
        const text = String(e);
        if (!isPermissionError(text) && !isMissingFileError(text)) {
          setError(text);
        }
      }

      const limitOut = await client.shellExec([
        "sh",
        "-c",
        `cat ${BATTERY_PATHS.chargeLimit} 2>/dev/null`,
      ]).catch(() => "");
      setLimitSupported(parseChargeLimit(limitOut) !== null || limitOut.trim() !== "");

      trackToolEvent("battery_read", { kind: "status" });
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /** Read the drain ranking. */
  const readDrain = useCallback(async () => {
    setBusy("drain");
    setError(null);
    try {
      const out = await getAdbClient().shellExec([
        "dumpsys",
        "batterystats",
        "--charged",
      ]);
      setRanking(parsePowerRanking(out));
      setRankingRead(true);
      trackToolEvent("battery_read", { kind: "drain" });
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /** Make the phone say it is nearly empty. */
  const simulate = useCallback(async () => {
    setBusy("simulate");
    setError(null);
    setNotice(null);
    const client = getAdbClient();
    try {
      const level = Math.max(1, Math.min(99, Number(fakeLevel) || 10));
      for (const command of lowBatteryCommands(level)) {
        await client.shellExec(command);
      }
      const dump = await client.shellExec(["dumpsys", "battery"]);
      setBattery(parseBatteryDump(dump));
      setNotice(m.simulate.applied);
      trackToolEvent("battery_simulate", { kind: "low", level });
    } catch (e) {
      setNotice(m.simulate.failed);
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }, [fakeLevel, m.simulate.applied, m.simulate.failed]);

  /** Put the battery back as it was. */
  const reset = useCallback(async () => {
    setBusy("reset");
    setError(null);
    setNotice(null);
    const client = getAdbClient();
    try {
      for (const command of batteryRestoreCommands()) {
        await client.shellExec(command);
      }
      const dump = await client.shellExec(["dumpsys", "battery"]);
      setBattery(parseBatteryDump(dump));
      setNotice(m.simulate.resetting);
      trackToolEvent("battery_simulate", { kind: "reset" });
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }, [m.simulate.resetting]);

  /** Set the charge ceiling. */
  const setChargeLimit = useCallback(async () => {
    setBusy("limit");
    setError(null);
    setNotice(null);
    const client = getAdbClient();
    try {
      const percent = Math.max(0, Math.min(100, Number(limit) || 80));
      for (const command of chargeLimitCommands(percent)) {
        await client.shellExec(command);
      }
      const back = await client.shellExec(["sh", "-c", `cat ${BATTERY_PATHS.chargeLimit}`]);
      const value = parseChargeLimit(back);
      setLimitSupported(true);
      setNotice(value === null ? m.charge.failed : m.charge.applied);
      trackToolEvent("battery_charge_limit", { kind: percent > 0 ? "set" : "clear" });
    } catch (e) {
      const text = String(e);
      if (isMissingFileError(text)) {
        setLimitSupported(false);
        setNotice(m.charge.unsupported);
      } else if (isPermissionError(text)) {
        setNotice(m.charge.needsRoot);
      } else {
        setNotice(m.charge.failed);
      }
      setError(text);
    } finally {
      setBusy(null);
    }
  }, [limit, m.charge.applied, m.charge.failed, m.charge.needsRoot, m.charge.unsupported]);

  const connected = state.kind === "connected";
  const wear = stateOfHealth(chargeFull, chargeFullDesign);

  return (
    <>
      {/* ---- The numbers -------------------------------------------------- */}
      <section className="tk-panel">
        <h2 className="tk-panel-title">{m.status.heading}</h2>
        <p className="tk-panel-lead">{m.status.lead}</p>

        {!connected ? (
          <div className="tk-connect">
            <button
              type="button"
              className="tk-btn tk-btn-primary tk-btn-connect"
              onClick={() => void connect()}
              disabled={busy === "connect"}
            >
              {m.status.read}
            </button>
            <p className="tk-hint">{m.status.lead}</p>
          </div>
        ) : (
          <div className="tk-row tk-editor-actions">
            <button
              type="button"
              className="tk-btn"
              onClick={() => void read()}
              disabled={busy === "read"}
            >
              {busy === "read" ? m.status.reading : m.status.read}
            </button>
          </div>
        )}

        {battery && (
          <div className="tk-kv">
            <div>
              <span>{m.status.level}</span>
              <strong>{battery.level ?? "—"}%</strong>
            </div>
            <div>
              <span>{m.status.state}</span>
              <strong>{statusLabel(battery.status) ?? "—"}</strong>
            </div>
            <div>
              <span>{m.status.health}</span>
              <strong>{healthLabel(battery.health) ?? "—"}</strong>
            </div>
            <div>
              <span>{m.status.temperature}</span>
              <strong>
                {battery.temperature === null ? "—" : `${battery.temperature.toFixed(1)}°C`}
              </strong>
            </div>
            <div>
              <span>{m.status.voltage}</span>
              <strong>{battery.voltage === null ? "—" : `${battery.voltage} mV`}</strong>
            </div>
            <div>
              <span>{m.status.current}</span>
              <strong>
                {battery.currentNow === null ? "—" : `${battery.currentNow} µA`}
              </strong>
            </div>
            <div>
              <span>{m.status.technology}</span>
              <strong>{battery.technology ?? "—"}</strong>
            </div>
            <div>
              <span>{m.status.plugType}</span>
              <strong>
                {battery.usbPowered ? "USB" : battery.acPowered ? "AC" : battery.wirelessPowered ? "—" : "—"}
              </strong>
            </div>
            <div>
              <span>{m.status.cycleCount}</span>
              <strong>{cycleCount ?? "—"}</strong>
            </div>
            <div>
              <span>{m.status.chargeFull}</span>
              <strong>{chargeFull ?? "—"}</strong>
            </div>
            <div>
              <span>{m.status.chargeFullDesign}</span>
              <strong>{chargeFullDesign ?? "—"}</strong>
            </div>
            <div>
              <span>{m.status.healthPercent}</span>
              <strong>{wear === null ? "—" : `${wear.toFixed(1)}%`}</strong>
            </div>
          </div>
        )}

        {sysfsFailed && <p className="tk-hint">{m.status.noSysfs}</p>}
      </section>

      {/* ---- The drain ---------------------------------------------------- */}
      {connected && (
        <section className="tk-panel">
          <h2 className="tk-panel-title">{m.drain.heading}</h2>
          <p className="tk-panel-lead">{m.drain.lead}</p>

          <div className="tk-row tk-editor-actions">
            <button
              type="button"
              className="tk-btn"
              onClick={() => void readDrain()}
              disabled={busy === "drain"}
            >
              {m.drain.rank}
            </button>
          </div>

          {rankingRead && ranking.length === 0 ? (
            <p className="tk-listempty">{m.drain.noData}</p>
          ) : ranking.length > 0 ? (
            <div className="tk-tablewrap">
              <table className="tk-table">
                <thead>
                  <tr>
                    <th>{m.drain.app}</th>
                    <th>{m.drain.uid}</th>
                    <th>{m.drain.score}</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.map((entry) => (
                    <tr key={entry.package}>
                      <td className="tk-prop-key">{entry.package}</td>
                      <td>{entry.uid ?? "—"}</td>
                      <td>{entry.percent === null ? "—" : `${entry.percent}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {ranking.length > 0 && <p className="tk-hint">{m.drain.note}</p>}
        </section>
      )}

      {/* ---- The fake low battery ------------------------------------------ */}
      {connected && (
        <section className="tk-panel">
          <h2 className="tk-panel-title">{m.simulate.heading}</h2>
          <p className="tk-panel-lead">{m.simulate.lead}</p>

          <div className="tk-form-row">
            <div>
              <label className="tk-form-label" htmlFor="tk-batt-level">
                {m.simulate.level}
              </label>
              <input
                id="tk-batt-level"
                className="tk-input"
                value={fakeLevel}
                onChange={(e) => setFakeLevel(e.target.value)}
              />
            </div>
          </div>

          <div className="tk-row tk-editor-actions">
            <button
              type="button"
              className="tk-btn tk-btn-primary"
              disabled={busy === "simulate"}
              onClick={() => void simulate()}
            >
              {m.simulate.setLevel}
            </button>
            <button
              type="button"
              className="tk-btn"
              disabled={busy === "reset"}
              onClick={() => void reset()}
            >
              {m.simulate.reset}
            </button>
          </div>
          {notice && <p className="tk-hint">{notice}</p>}
          <p className="tk-danger-note">{m.simulate.warn}</p>
        </section>
      )}

      {/* ---- The charge ceiling -------------------------------------------- */}
      {connected && (
        <section className="tk-panel">
          <h2 className="tk-panel-title">{m.charge.heading}</h2>
          <p className="tk-panel-lead">{m.charge.lead}</p>

          {limitSupported === false && <p className="tk-listempty">{m.charge.unsupported}</p>}

          <div className="tk-form-row">
            <div>
              <label className="tk-form-label" htmlFor="tk-batt-limit">
                {m.charge.limit}
              </label>
              <input
                id="tk-batt-limit"
                className="tk-input"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
              />
            </div>
          </div>

          <div className="tk-row tk-editor-actions">
            <button
              type="button"
              className="tk-btn tk-btn-primary"
              disabled={busy === "limit"}
              onClick={() => void setChargeLimit()}
            >
              {m.charge.setLimit}
            </button>
            <button
              type="button"
              className="tk-btn"
              disabled={busy === "limit"}
              onClick={() => {
                setLimit("0");
                void setChargeLimit();
              }}
            >
              {m.charge.clearLimit}
            </button>
          </div>
          <p className="tk-hint tk-mono">{BATTERY_PATHS.chargeLimit}</p>
        </section>
      )}

      {error && <p className="tk-error">{error}</p>}
    </>
  );
}
