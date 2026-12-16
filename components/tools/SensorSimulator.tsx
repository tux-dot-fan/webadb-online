"use client";

/**
 * The sensor simulator.
 *
 * Three panels and one honest gap:
 *
 * 1. **The sensors** — the inventory the service reports, and the
 *    operation mode it is in.
 * 2. **The fake position** — a mock GPS provider, driven along a
 *    route. This works: Android 12 added `cmd location providers`, and
 *    the shell can add a test provider, enable it and move it.
 * 3. **The injection mode** — the half of sensor injection a shell
 *    can reach. The service is switched into DATA_INJECTION for a
 *    named package; the values themselves still have to come from that
 *    package's own app.
 * 4. **The shake** — what cannot be done, and why.
 *
 * The mock provider is removed when the panel stops it and when the
 * page is left. A provider left behind keeps faking the phone's
 * position for every app on it.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import {
  getAdbClient,
  NoDeviceSelectedError,
  type ConnectionState,
} from "@/lib/adb-client";
import type { Locale } from "@/lib/i18n/locales";
import type { ToolsMessages } from "@/lib/tools/messages";
import {
  dataInjectionCommands,
  isMissingProvidersCommand,
  isValidLatitude,
  isValidLongitude,
  LOCATION_PROVIDERS,
  mockLocationCleanupCommands,
  mockLocationCommands,
  parseLastLocation,
  parseMockLocationUid,
  parseSensorList,
  parseSensorMode,
  routePointAt,
  type RoutePoint,
  type SensorInfo,
  type SensorMode,
} from "@/lib/tools/sensor";
import { trackToolEvent } from "@/lib/tools/posthog";

export interface SensorSimulatorProps {
  locale: Locale;
  messages: ToolsMessages["sensor"];
  common: ToolsMessages["common"];
}

const MODE_LABEL: Record<SensorMode, keyof ToolsMessages["sensor"]["sensors"]> = {
  NORMAL: "modeNormal",
  DATA_INJECTION: "modeInjection",
  RESTRICTED: "modeRestricted",
  REPLAY_DATA_INJECTION: "modeInjection",
  HAL_BYPASS_REPLAY_DATA_INJECTION: "modeInjection",
};

export function SensorSimulator({ locale, messages: m }: SensorSimulatorProps) {
  const [state, setState] = useState<ConnectionState>({ kind: "disconnected" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // ---- The sensors.
  const [sensors, setSensors] = useState<SensorInfo[]>([]);
  const [mode, setMode] = useState<SensorMode>("NORMAL");

  // ---- The fake position.
  const [provider, setProvider] = useState<string>("gps");
  const [latitude, setLatitude] = useState("37.4215");
  const [longitude, setLongitude] = useState("-122.0843");
  const [accuracy, setAccuracy] = useState("5");
  const [enabled, setEnabled] = useState(false);
  const [route, setRoute] = useState<RoutePoint[]>([]);
  const [routeIndex, setRouteIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const providerRef = useRef<string | null>(null);

  // ---- The injection mode.
  const [injectionPackage, setInjectionPackage] = useState("");

  useEffect(() => {
    const client = getAdbClient();
    void client.tryReconnect();
    return client.subscribe((next) => setState(next));
  }, []);

  /**
   * The provider is removed when the panel goes away.
   *
   * A mock provider that is left in place keeps feeding the fake
   * position to every app on the phone, and nothing else will remove
   * it.
   */
  useEffect(() => {
    return () => {
      const provider = providerRef.current;
      if (!provider) return;
      providerRef.current = null;
      void (async () => {
        for (const command of mockLocationCleanupCommands(provider)) {
          try {
            await getAdbClient().shellExec(command);
          } catch {
            /* the provider may already be gone */
          }
        }
      })();
    };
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

  /** Read the sensor inventory. */
  const readSensors = useCallback(async () => {
    setBusy("sensors");
    setError(null);
    try {
      const out = await getAdbClient().shellExec(["dumpsys", "sensorservice"]);
      setSensors(parseSensorList(out));
      setMode(parseSensorMode(out));
      trackToolEvent("sensors_read", { kind: "inventory" });
    } catch (e) {
      setSensors([]);
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /** Read the position the service last saw. */
  const readPosition = useCallback(async () => {
    try {
      const out = await getAdbClient().shellExec([
        "sh",
        "-c",
        "dumpsys location | grep 'last location' | head -1",
      ]);
      setPosition(parseLastLocation(out));
    } catch {
      setPosition(null);
    }
  }, []);

  /** Put the fake position where the inputs say. */
  const setLocation = useCallback(
    async (point: RoutePoint) => {
      setBusy("gps");
      setError(null);
      setNotice(null);
      try {
        const client = getAdbClient();
        for (const command of mockLocationCommands(provider, point)) {
          let out = "";
          try {
            out = await client.shellExec(command);
          } catch (e) {
            const text = String(e);
            // The app op was refused: grant it for the uid the error
            // names and try again.
            const uid = parseMockLocationUid(text);
            if (uid !== null) {
              await client.shellExec([
                "appops",
                "set",
                String(uid),
                "android:mock_location",
                "allow",
              ]);
              out = await client.shellExec(command);
            } else {
              throw new Error(text);
            }
          }
          if (isMissingProvidersCommand(out)) {
            throw new Error("providers");
          }
        }
        providerRef.current = provider;
        setEnabled(true);
        setNotice(m.gps.applied);
        await readPosition();
        trackToolEvent("mock_location_set", { kind: "gps" });
      } catch (e) {
        const text = String(e);
        setError(
          text.includes("providers")
            ? m.gps.needsAndroid12
            : text.includes("not allowed to perform MOCK_LOCATION")
              ? m.gps.failed
              : text,
        );
      } finally {
        setBusy(null);
      }
    },
    [provider, readPosition, m.gps.applied, m.gps.failed, m.gps.needsAndroid12],
  );

  /** Take the fake position away. */
  const clearLocation = useCallback(async () => {
    setBusy("gps-off");
    setError(null);
    try {
      for (const command of mockLocationCleanupCommands(provider)) {
        await getAdbClient().shellExec(command);
      }
      providerRef.current = null;
      setEnabled(false);
      setPlaying(false);
      setNotice(m.gps.enabled);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }, [provider, m.gps.enabled]);

  /** Move the fake position to the next waypoint. */
  const step = useCallback(
    async (index: number) => {
      const point = routePointAt(route, index);
      if (!point) return;
      setRouteIndex(index);
      await setLocation(point);
    },
    [route, setLocation],
  );

  // The route plays itself while it is running.
  useEffect(() => {
    if (!playing || route.length === 0) return;
    const timer = setInterval(() => {
      void step((routeIndex + 1) % route.length);
    }, 2000);
    return () => clearInterval(timer);
  }, [playing, route, routeIndex, step]);

  /** Switch the sensor service into data-injection mode. */
  const setInjection = useCallback(
    async (enable: boolean) => {
      setBusy("injection");
      setError(null);
      setNotice(null);
      try {
        const client = getAdbClient();
        const command = enable
          ? dataInjectionCommands(injectionPackage.trim())[0]
          : dataInjectionCommands("")[1];
        await client.shellExec(command);
        setNotice(m.injection.applied);
        await readSensors();
        trackToolEvent("sensor_injection", { kind: enable ? "on" : "off" });
      } catch (e) {
        setNotice(m.injection.failed);
        setError(String(e));
      } finally {
        setBusy(null);
      }
    },
    [injectionPackage, readSensors, m.injection.applied, m.injection.failed],
  );

  const connected = state.kind === "connected";

  const lat = Number(latitude);
  const lon = Number(longitude);
  const acc = Number(accuracy);

  return (
    <>
      {/* ---- The sensors ------------------------------------------------- */}
      <section className="tk-panel">
        <h2 className="tk-panel-title">{m.sensors.heading}</h2>
        <p className="tk-panel-lead">{m.sensors.lead}</p>

        {!connected ? (
          <div className="tk-connect">
            <button
              type="button"
              className="tk-btn tk-btn-primary tk-btn-connect"
              onClick={() => void connect()}
              disabled={busy === "connect"}
            >
              {m.sensors.read}
            </button>
            <p className="tk-hint">{m.sensors.lead}</p>
          </div>
        ) : (
          <div className="tk-row tk-editor-actions">
            <button
              type="button"
              className="tk-btn"
              onClick={() => void readSensors()}
              disabled={busy === "sensors"}
            >
              {busy === "sensors" ? m.sensors.reading : m.sensors.read}
            </button>
            {sensors.length > 0 && (
              <span className="tk-pill tk-pill-kind">
                {m.sensors.mode}: {m.sensors[MODE_LABEL[mode]]}
              </span>
            )}
          </div>
        )}

        {sensors.length > 0 && (
          <div className="tk-tablewrap">
            <table className="tk-table">
              <thead>
                <tr>
                  <th>{m.sensors.name}</th>
                  <th>{m.sensors.type}</th>
                  <th>{m.sensors.vendor}</th>
                  <th>{m.sensors.version}</th>
                  <th>{m.sensors.maxRange}</th>
                  <th>{m.sensors.resolution}</th>
                  <th>{m.sensors.power}</th>
                </tr>
              </thead>
              <tbody>
                {sensors.map((sensor) => (
                  <tr key={sensor.handle}>
                    <td className="tk-prop-key">{sensor.name}</td>
                    <td>{sensor.type}</td>
                    <td>{sensor.vendor}</td>
                    <td>{sensor.version}</td>
                    <td>{sensor.maxRange}</td>
                    <td>{sensor.resolution}</td>
                    <td>{sensor.power}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---- The fake position ------------------------------------------- */}
      {connected && (
        <section className="tk-panel">
          <h2 className="tk-panel-title">{m.gps.heading}</h2>
          <p className="tk-panel-lead">{m.gps.lead}</p>

          <div className="tk-form">
            <label className="tk-form-label" htmlFor="tk-sensor-provider">
              {m.gps.provider}
            </label>
            <select
              id="tk-sensor-provider"
              className="tk-select"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
            >
              {LOCATION_PROVIDERS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <div className="tk-form-row">
              <div>
                <label className="tk-form-label" htmlFor="tk-sensor-lat">
                  {m.gps.latitude}
                </label>
                <input
                  id="tk-sensor-lat"
                  className="tk-input"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                />
              </div>
              <div>
                <label className="tk-form-label" htmlFor="tk-sensor-lon">
                  {m.gps.longitude}
                </label>
                <input
                  id="tk-sensor-lon"
                  className="tk-input"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                />
              </div>
              <div>
                <label className="tk-form-label" htmlFor="tk-sensor-acc">
                  {m.gps.accuracy}
                </label>
                <input
                  id="tk-sensor-acc"
                  className="tk-input"
                  value={accuracy}
                  onChange={(e) => setAccuracy(e.target.value)}
                />
              </div>
            </div>

            <div className="tk-form-actions">
              <button
                type="button"
                className="tk-btn tk-btn-primary"
                disabled={
                  busy === "gps" ||
                  !isValidLatitude(lat) ||
                  !isValidLongitude(lon)
                }
                onClick={() =>
                  void setLocation({
                    latitude: lat,
                    longitude: lon,
                    accuracy: Number.isFinite(acc) ? acc : 5,
                  })
                }
              >
                {busy === "gps" ? m.gps.setting : m.gps.set}
              </button>
              <button
                type="button"
                className="tk-btn"
                disabled={busy === "gps-off" || !enabled}
                onClick={() => void clearLocation()}
              >
                {m.gps.disable}
              </button>
            </div>
          </div>

          {enabled && <p className="tk-hint">{m.gps.active}</p>}
          {notice && <p className="tk-hint">{notice}</p>}

          {position && (
            <p className="tk-hint tk-mono">
              {position.latitude}, {position.longitude}
            </p>
          )}

          <h3 className="tk-subheading">{m.gps.route}</h3>
          <div className="tk-form-row">
            <div>
              <label className="tk-form-label" htmlFor="tk-route-lat">
                {m.gps.latitude}
              </label>
              <input
                id="tk-route-lat"
                className="tk-input"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
              />
            </div>
            <div>
              <label className="tk-form-label" htmlFor="tk-route-lon">
                {m.gps.longitude}
              </label>
              <input
                id="tk-route-lon"
                className="tk-input"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
              />
            </div>
          </div>
          <div className="tk-form-actions">
            <button
              type="button"
              className="tk-btn"
              disabled={!isValidLatitude(lat) || !isValidLongitude(lon)}
              onClick={() => {
                setRoute((prev) => [
                  ...prev,
                  {
                    latitude: lat,
                    longitude: lon,
                    accuracy: Number.isFinite(acc) ? acc : 5,
                  },
                ]);
              }}
            >
              {m.gps.addPoint}
            </button>
            <button
              type="button"
              className="tk-btn"
              disabled={route.length === 0}
              onClick={() => {
                setRoute((prev) => prev.slice(0, -1));
              }}
            >
              {m.gps.removePoint}
            </button>
            <button
              type="button"
              className="tk-btn"
              disabled={route.length === 0}
              onClick={() => {
                setRoute([]);
                setRouteIndex(0);
                setPlaying(false);
              }}
            >
              {m.gps.clearPoints}
            </button>
            <button
              type="button"
              className="tk-btn"
              disabled={route.length === 0}
              onClick={() => void step(routeIndex)}
            >
              {m.gps.step}
            </button>
            <button
              type="button"
              className="tk-btn tk-btn-primary"
              disabled={route.length === 0}
              onClick={() => setPlaying((prev) => !prev)}
            >
              {playing ? m.gps.stop : m.gps.play}
            </button>
          </div>

          {route.length === 0 ? (
            <p className="tk-listempty">{m.gps.noPoints}</p>
          ) : (
            <ol className="tk-plain-list">
              {route.map((point, i) => (
                <li key={`${point.latitude},${point.longitude},${i}`} className="tk-mono">
                  {point.latitude}, {point.longitude}
                  {i === routeIndex ? " ←" : ""}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {/* ---- The injection mode ------------------------------------------ */}
      {connected && (
        <section className="tk-panel">
          <h2 className="tk-panel-title">{m.injection.heading}</h2>
          <p className="tk-panel-lead">{m.injection.lead}</p>

          <div className="tk-form">
            <label className="tk-form-label" htmlFor="tk-injection-pkg">
              {m.injection.package}
            </label>
            <input
              id="tk-injection-pkg"
              className="tk-input"
              placeholder={m.injection.placeholder}
              value={injectionPackage}
              onChange={(e) => setInjectionPackage(e.target.value)}
            />
            <div className="tk-form-actions">
              <button
                type="button"
                className="tk-btn tk-btn-primary"
                disabled={busy === "injection" || !injectionPackage.trim()}
                onClick={() => void setInjection(true)}
              >
                {m.injection.enable}
              </button>
              <button
                type="button"
                className="tk-btn"
                disabled={busy === "injection"}
                onClick={() => void setInjection(false)}
              >
                {m.injection.disable}
              </button>
            </div>
            <p className="tk-hint">{m.injection.explain}</p>
          </div>
        </section>
      )}

      {/* ---- What cannot be done ----------------------------------------- */}
      <section className="tk-panel">
        <h2 className="tk-panel-title">{m.shake.heading}</h2>
        <p className="tk-panel-lead">{m.shake.lead}</p>
        <p className="tk-danger-note">{m.shake.unavailable}</p>
        <p className="tk-body">{m.shake.reason}</p>
        <p className="tk-body">{m.shake.alternative}</p>
      </section>

      {error && <p className="tk-error">{error}</p>}
    </>
  );
}
