"use client";

/**
 * The network tools.
 *
 * The phone's own addresses, its own radios, and the USB link the
 * browser is using to talk to it.
 *
 * The one thing this cannot do is open a socket. A browser cannot,
 * so webadb cannot act as a network client: it reads what the phone
 * knows and switches what the phone does. The packet capture is the
 * phone's own tcpdump, running on the phone, with the file pulled
 * back over ADB.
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
  airplaneModeCommands,
  parseAirplaneMode,
  parseBluetoothStatus,
  parseDnsServers,
  parseDumpsysWifi,
  parseIpAddr,
  parseIpLink,
  parseMobileDataState,
  parseRoutes,
  parseUsbDescriptors,
  parseWifiStatus,
  radioCommands,
  type BluetoothInfo,
  type NetworkInterface,
  type UsbInfo,
  type WifiInfo,
} from "@/lib/tools/network";
import { trackToolEvent } from "@/lib/tools/posthog";

export interface NetworkToolsProps {
  locale: Locale;
  messages: ToolsMessages["net"];
  common: ToolsMessages["common"];
}

/** Where the capture is written, in the shell's own directory. */
const CAPTURE_PATH = "/data/local/tmp/webadb/capture.pcap";

export function NetworkTools({ locale, messages: m }: NetworkToolsProps) {
  const [state, setState] = useState<ConnectionState>({ kind: "disconnected" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [interfaces, setInterfaces] = useState<NetworkInterface[]>([]);
  const [dns, setDns] = useState<string[]>([]);
  const [wifi, setWifi] = useState<WifiInfo | null>(null);
  const [bluetooth, setBluetooth] = useState<BluetoothInfo | null>(null);
  const [usb, setUsb] = useState<UsbInfo | null>(null);
  const [identity, setIdentity] = useState<Record<string, string>>({});
  const [routes, setRoutes] = useState<string[]>([]);

  const [airplane, setAirplane] = useState<boolean | null>(null);
  const [dataOn, setDataOn] = useState<boolean | null>(null);

  const [capturing, setCapturing] = useState(false);
  const [captureSeconds, setCaptureSeconds] = useState("10");
  const [captureSize, setCaptureSize] = useState<number | null>(null);
  const [hasTcpdump, setHasTcpdump] = useState<boolean | null>(null);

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

  /** Read everything the phone will say. */
  const read = useCallback(async () => {
    setBusy("read");
    setError(null);
    setNotice(null);
    const client = getAdbClient();
    try {
      const addr = await client.shellExec(["ip", "-o", "addr"]);
      const link = await client.shellExec(["ip", "link"]);
      const merged = new Map<string, NetworkInterface>();
      for (const item of parseIpAddr(addr)) merged.set(item.name, item);
      for (const item of parseIpLink(link)) {
        const existing = merged.get(item.name);
        if (existing) {
          existing.up = item.up;
          existing.state = item.state;
          existing.mac = existing.mac ?? item.mac;
        } else {
          merged.set(item.name, item);
        }
      }
      setInterfaces([...merged.values()]);

      const dnsOut = await client.shellExec([
        "sh",
        "-c",
        "getprop net.dns1; getprop net.dns2",
      ]);
      setDns(parseDnsServers(dnsOut));

      const wifiOut = await client.shellExec(["sh", "-c", "cmd wifi status 2>/dev/null"]);
      if (wifiOut.trim()) {
        setWifi(parseWifiStatus(wifiOut));
      } else {
        const fallback = await client.shellExec(["dumpsys", "wifi"]);
        setWifi(parseDumpsysWifi(fallback));
      }

      const btOut = await client.shellExec(["dumpsys", "bluetooth_manager"]);
      setBluetooth(parseBluetoothStatus(btOut));

      const usbOut = await client.shellExec(["dumpsys", "usb"]);
      setUsb(parseUsbDescriptors(usbOut));

      const props = await client.shellExec([
        "sh",
        "-c",
        "getprop ro.serialno; getprop ro.product.model; getprop ro.product.name; getprop ro.product.device",
      ]);
      const [serial, model, product, device] = props.split("\n").map((l) => l.trim());
      setIdentity({ serial, model, product, device });

      const routeOut = await client.shellExec(["ip", "route"]);
      setRoutes(parseRoutes(routeOut).map((r) => r.destination));

      const airplaneOut = await client.shellExec([
        "sh",
        "-c",
        "settings get global airplane_mode_on",
      ]);
      setAirplane(parseAirplaneMode(airplaneOut));

      const dataOut = await client.shellExec(["dumpsys", "telephony.registry"]);
      setDataOn(parseMobileDataState(dataOut));

      setHasTcpdump(await client.hasCommand("tcpdump"));
      trackToolEvent("network_read", { kind: "inventory" });
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /** Switch a radio, then read the state back. */
  const toggle = useCallback(
    async (what: "airplane" | "data" | "wifi", on: boolean) => {
      setBusy(what);
      setError(null);
      setNotice(null);
      const client = getAdbClient();
      try {
        if (what === "airplane") {
          for (const command of airplaneModeCommands(on)) {
            try {
              await client.shellExec(command);
            } catch {
              // The modern command is not there; the fallback is.
              if (command[0] !== "cmd") throw new Error("airplane");
            }
          }
          const back = await client.shellExec([
            "sh",
            "-c",
            "settings get global airplane_mode_on",
          ]);
          setAirplane(parseAirplaneMode(back));
        } else if (what === "data") {
          await client.shellExec(radioCommands("data", on)[0]);
          const back = await client.shellExec(["dumpsys", "telephony.registry"]);
          setDataOn(parseMobileDataState(back));
        } else {
          await client.shellExec(radioCommands("wifi", on)[0]);
          const back = await client.shellExec(["sh", "-c", "cmd wifi status 2>/dev/null"]);
          setWifi(parseWifiStatus(back));
        }
        setNotice(m.toggles.applied);
        trackToolEvent("network_toggle", { kind: what, state: on ? "on" : "off" });
      } catch (e) {
        setNotice(m.toggles.failed);
        setError(String(e));
      } finally {
        setBusy(null);
      }
    },
    [m.toggles.applied, m.toggles.failed],
  );

  /** Start a capture on the phone, then pull the file back. */
  const capture = useCallback(async () => {
    setBusy("capture");
    setError(null);
    setNotice(null);
    const client = getAdbClient();
    try {
      if (!(await client.hasCommand("tcpdump"))) {
        setHasTcpdump(false);
        setNotice(m.capture.noTcpdump);
        return;
      }
      const seconds = Math.max(1, Math.min(300, Number(captureSeconds) || 10));
      await client.shellExec([
        "sh",
        "-c",
        `mkdir -p /data/local/tmp/webadb; rm -f ${CAPTURE_PATH}`,
      ]);
      // The capture runs on the phone; the browser only waits for it.
      await client.shellExec([
        "sh",
        "-c",
        `tcpdump -i any -s 0 -w ${CAPTURE_PATH} -c 2000 & echo $!`,
      ]);
      setCapturing(true);
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
      await client.shellExec(["sh", "-c", `pkill -f tcpdump || true`]);
      setCapturing(false);

      const listing = await client.shellExec([
        "sh",
        "-c",
        `ls -l ${CAPTURE_PATH} 2>/dev/null || echo missing`,
      ]);
      const size = listing.match(/(\d+)\s+bytes/)?.[1];
      if (!size) {
        setNotice(m.capture.noPackets);
        return;
      }
      setCaptureSize(Number(size));
      setNotice(m.capture.saved);
      trackToolEvent("network_capture", { kind: "pcap", bytes: Number(size) });
    } catch (e) {
      setCapturing(false);
      setNotice(m.capture.failed);
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }, [captureSeconds, m.capture.failed, m.capture.noPackets, m.capture.noTcpdump, m.capture.saved]);

  /** Pull the capture back and offer it. */
  const pull = useCallback(async () => {
    setBusy("pull");
    setError(null);
    try {
      const bytes = await getAdbClient().readFileBytes(CAPTURE_PATH);
      const blob = new Blob([bytes as unknown as BlobPart], {
        type: "application/vnd.tcpdump.pcap",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "webadb-capture.pcap";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  const connected = state.kind === "connected";
  const onOff = (value: boolean | null) => (value === null ? "—" : value ? "on" : "off");

  return (
    <>
      {/* ---- The inventory ------------------------------------------------ */}
      <section className="tk-panel">
        <h2 className="tk-panel-title">{m.info.heading}</h2>
        <p className="tk-panel-lead">{m.info.lead}</p>

        {!connected ? (
          <div className="tk-connect">
            <button
              type="button"
              className="tk-btn tk-btn-primary tk-btn-connect"
              onClick={() => void connect()}
              disabled={busy === "connect"}
            >
              {m.info.read}
            </button>
            <p className="tk-hint">{m.info.lead}</p>
          </div>
        ) : (
          <div className="tk-row tk-editor-actions">
            <button
              type="button"
              className="tk-btn"
              onClick={() => void read()}
              disabled={busy === "read"}
            >
              {busy === "read" ? m.info.reading : m.info.read}
            </button>
          </div>
        )}

        {interfaces.length > 0 && (
          <>
            <h3 className="tk-subheading">{m.info.addresses}</h3>
            <div className="tk-tablewrap">
              <table className="tk-table">
                <thead>
                  <tr>
                    <th>{m.info.addresses}</th>
                    <th>{m.info.mac}</th>
                    <th>{m.host.speed}</th>
                  </tr>
                </thead>
                <tbody>
                  {interfaces.map((item) => (
                    <tr key={item.name}>
                      <td className="tk-prop-key">
                        {item.name}
                        {item.addresses.length > 0 && (
                          <div className="tk-mono tk-dim">
                            {item.addresses.map((a) => `${a.address}/${a.prefix ?? ""}`).join(" ")}
                          </div>
                        )}
                      </td>
                      <td className="tk-mono">{item.mac ?? "—"}</td>
                      <td>{item.state ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {dns.length > 0 && (
          <>
            <h3 className="tk-subheading">{m.info.dns}</h3>
            <p className="tk-mono">{dns.join(", ")}</p>
          </>
        )}

        {routes.length > 0 && (
          <>
            <h3 className="tk-subheading">{m.info.addresses}</h3>
            <p className="tk-mono tk-dim">{routes.join("  ")}</p>
          </>
        )}

        {wifi && (
          <>
            <h3 className="tk-subheading">{m.info.wifi}</h3>
            {wifi.ssid === null && wifi.enabled === false ? (
              <p className="tk-listempty">{m.info.noWifi}</p>
            ) : (
              <div className="tk-kv">
                <div>
                  <span>{m.info.wifiSsid}</span>
                  <strong>{wifi.ssid ?? "—"}</strong>
                </div>
                <div>
                  <span>{m.info.wifiBssid}</span>
                  <strong className="tk-mono">{wifi.bssid ?? "—"}</strong>
                </div>
                <div>
                  <span>{m.info.wifiSignal}</span>
                  <strong>{wifi.rssi ?? "—"}</strong>
                </div>
                <div>
                  <span>{m.info.wifiSpeed}</span>
                  <strong>{wifi.linkSpeed ?? "—"}</strong>
                </div>
                <div>
                  <span>{m.info.wifiFrequency}</span>
                  <strong>{wifi.frequency ?? "—"}</strong>
                </div>
                <div>
                  <span>{m.info.wifiState}</span>
                  <strong>{wifi.state ?? "—"}</strong>
                </div>
              </div>
            )}
          </>
        )}

        {bluetooth && (
          <>
            <h3 className="tk-subheading">{m.info.bluetooth}</h3>
            {bluetooth.enabled === null ? (
              <p className="tk-listempty">{m.info.noBluetooth}</p>
            ) : (
              <div className="tk-kv">
                <div>
                  <span>{m.info.bluetoothName}</span>
                  <strong>{bluetooth.name ?? "—"}</strong>
                </div>
                <div>
                  <span>{m.info.bluetoothState}</span>
                  <strong>{bluetooth.state ?? onOff(bluetooth.enabled)}</strong>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* ---- The switches ------------------------------------------------- */}
      {connected && (
        <section className="tk-panel">
          <h2 className="tk-panel-title">{m.toggles.heading}</h2>
          <p className="tk-panel-lead">{m.toggles.lead}</p>

          <div className="tk-row tk-editor-actions">
            <span className="tk-pill">
              {m.toggles.airplane}: {onOff(airplane)}
            </span>
            <button
              type="button"
              className="tk-btn"
              disabled={busy === "airplane" || airplane === null}
              onClick={() => void toggle("airplane", !airplane)}
            >
              {airplane ? m.toggles.apply : m.toggles.apply}
            </button>
            <span className="tk-pill">
              {m.toggles.mobileData}: {onOff(dataOn)}
            </span>
            <button
              type="button"
              className="tk-btn"
              disabled={busy === "data" || dataOn === null}
              onClick={() => void toggle("data", !dataOn)}
            >
              {m.toggles.apply}
            </button>
            <span className="tk-pill">
              {m.toggles.wifi}: {onOff(wifi?.enabled ?? null)}
            </span>
            <button
              type="button"
              className="tk-btn"
              disabled={busy === "wifi" || wifi?.enabled === null}
              onClick={() => void toggle("wifi", !(wifi?.enabled ?? false))}
            >
              {m.toggles.apply}
            </button>
          </div>
          {notice && <p className="tk-hint">{notice}</p>}
        </section>
      )}

      {/* ---- The capture -------------------------------------------------- */}
      {connected && (
        <section className="tk-panel">
          <h2 className="tk-panel-title">{m.capture.heading}</h2>
          <p className="tk-panel-lead">{m.capture.lead}</p>

          {hasTcpdump === false && <p className="tk-listempty">{m.capture.noTcpdump}</p>}

          <div className="tk-form-row">
            <div>
              <label className="tk-form-label" htmlFor="tk-net-seconds">
                {m.capture.seconds}
              </label>
              <input
                id="tk-net-seconds"
                className="tk-input"
                value={captureSeconds}
                onChange={(e) => setCaptureSeconds(e.target.value)}
              />
            </div>
          </div>

          <div className="tk-row tk-editor-actions">
            <button
              type="button"
              className="tk-btn tk-btn-primary"
              disabled={busy === "capture" || capturing}
              onClick={() => void capture()}
            >
              {capturing ? m.capture.capturing : m.capture.start}
            </button>
            {captureSize !== null && (
              <button type="button" className="tk-btn" onClick={() => void pull()}>
                {m.capture.pull}
              </button>
            )}
            {captureSize !== null && (
              <span className="tk-pill">
                {m.capture.size}: {captureSize}
              </span>
            )}
          </div>
        </section>
      )}

      {/* ---- The host ----------------------------------------------------- */}
      {connected && (
        <section className="tk-panel">
          <h2 className="tk-panel-title">{m.host.heading}</h2>
          <p className="tk-panel-lead">{m.host.lead}</p>
          <div className="tk-kv">
            <div>
              <span>{m.host.serial}</span>
              <strong className="tk-mono">{identity.serial || "—"}</strong>
            </div>
            <div>
              <span>{m.host.model}</span>
              <strong>{identity.model || "—"}</strong>
            </div>
            <div>
              <span>{m.host.product}</span>
              <strong>{identity.product || "—"}</strong>
            </div>
            <div>
              <span>{m.host.device}</span>
              <strong>{identity.device || "—"}</strong>
            </div>
            <div>
              <span>{m.host.speed}</span>
              <strong>{usb?.speed ?? "—"}</strong>
            </div>
            <div>
              <span>{m.host.usb}</span>
              <strong className="tk-mono">
                {usb?.vendorId && usb?.productId
                  ? `${usb.vendorId}:${usb.productId}`
                  : "—"}
              </strong>
            </div>
          </div>
        </section>
      )}

      {error && <p className="tk-error">{error}</p>}
    </>
  );
}
