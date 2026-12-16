/**
 * The network tools.
 *
 * Everything here reads the phone's own network configuration and
 * switches the phone's own radios. Nothing here opens a socket: a
 * browser cannot, so webadb cannot act as a network client. It reads
 * what the phone knows and changes what the phone does.
 *
 * The commands are the standard toybox ones, and every Android
 * version prints them a little differently, so each parser accepts
 * more than one shape.
 */

/** One address on an interface. */
export interface NetworkAddress {
  /** "inet" for IPv4, "inet6" for IPv6. */
  family: string;
  /** The address, without the prefix length. */
  address: string;
  /** The prefix length, e.g. "24". */
  prefix: string | null;
}

/** One network interface. */
export interface NetworkInterface {
  /** The name, e.g. "wlan0". */
  name: string;
  /** The addresses it holds. */
  addresses: NetworkAddress[];
  /** The hardware address, when it has one. */
  mac: string | null;
  /** The link state, e.g. "UP". */
  state: string | null;
  /** Is the interface up? */
  up: boolean;
}

/**
 * The interfaces, from `ip -o addr`.
 *
 * The lines look like:
 *
 *     2: wlan0 inet 192.168.1.5/24 brd 192.168.1.255 scope global wlan0
 *
 * The second field is the family and the third is the address with
 * its prefix length.
 */
export function parseIpAddr(output: string): NetworkInterface[] {
  const interfaces = new Map<string, NetworkInterface>();
  for (const line of output.split("\n")) {
    const match = line.trim().match(/^(\d+):\s+(\S+)\s+(inet6?|link)\s+(\S+)/);
    if (!match) continue;
    const name = match[2];
    const family = match[3];
    const value = match[4];
    const existing =
      interfaces.get(name) ??
      ({ name, addresses: [], mac: null, state: null, up: false } as NetworkInterface);
    if (family === "link") {
      existing.mac = value;
    } else {
      const [address, prefix] = value.split("/");
      existing.addresses.push({ family, address, prefix: prefix ?? null });
    }
    interfaces.set(name, existing);
  }
  return [...interfaces.values()];
}

/**
 * The link state, from `ip link`.
 *
 * The flags are in the angle brackets: "<BROADCAST,MULTICAST,UP,LOWER_UP>",
 * and the state is the word after "state".
 */
export function parseIpLink(output: string): NetworkInterface[] {
  const interfaces = new Map<string, NetworkInterface>();
  for (const line of output.split("\n")) {
    const match = line.match(/^(\d+):\s+(\S+):\s+<([^>]*)>.*?state\s+(\S+)/);
    if (!match) continue;
    const name = match[2];
    const flags = match[3].split(",");
    const existing =
      interfaces.get(name) ??
      ({ name, addresses: [], mac: null, state: null, up: false } as NetworkInterface);
    existing.up = flags.includes("UP");
    existing.state = match[4];
    interfaces.set(name, existing);
  }
  return [...interfaces.values()];
}

/** The Wi-Fi's own report. */
export interface WifiInfo {
  /** Is the radio on? */
  enabled: boolean | null;
  /** The network's name. */
  ssid: string | null;
  /** The access point's hardware address. */
  bssid: string | null;
  /** The signal, in dBm. */
  rssi: number | null;
  /** The link speed, e.g. "866Mbps". */
  linkSpeed: string | null;
  /** The frequency, e.g. "5180MHz". */
  frequency: string | null;
  /** The band, e.g. "5GHz". */
  band: string | null;
  /** The connection state, e.g. "CONNECTED". */
  state: string | null;
  /** The supplicant's state, e.g. "COMPLETED". */
  supplicantState: string | null;
  /** The standard, e.g. "6". */
  standard: string | null;
}

/**
 * The Wi-Fi, from `cmd wifi status` (Android 10 and newer).
 *
 * The command prints a line per fact:
 *
 *     Wifi is enabled
 *     Wifi is connected
 *     WifiInfo: SSID: MyNet, BSSID: aa:bb:cc:dd:ee:ff, RSSI: -55, linkSpeed: 866Mbps
 */
export function parseWifiStatus(output: string): WifiInfo {
  const info: WifiInfo = {
    enabled: null,
    ssid: null,
    bssid: null,
    rssi: null,
    linkSpeed: null,
    frequency: null,
    band: null,
    state: null,
    supplicantState: null,
    standard: null,
  };
  const enabled = output.match(/^Wifi is (enabled|disabled)/m);
  if (enabled) info.enabled = enabled[1] === "enabled";
  const connected = output.match(/^Wifi is (connected|disconnected)/m);
  if (connected) info.state = connected[1] === "connected" ? "CONNECTED" : "DISCONNECTED";
  const line = output.match(/WifiInfo:\s*(.+)/);
  const source = line?.[1] ?? "";
  const field = (name: string) =>
    source.match(new RegExp(`${name}:\\s*([^,]+)`))?.[1]?.trim().replace(/[;,]+$/, "") ?? null;
  info.ssid = field("SSID") ?? null;
  info.bssid = field("BSSID") ?? null;
  info.rssi = field("RSSI") ? Number(field("RSSI")) : null;
  info.linkSpeed = field("linkSpeed") ?? null;
  info.frequency = field("Frequency") ?? null;
  info.band = field("Band") ?? null;
  // The connection state is not on this line — "Supplicant state" is
  // a different thing — so it is only taken from the lines above.
  info.supplicantState = field("Supplicant state") ?? null;
  info.standard = field("Wi-Fi standard") ?? null;
  return info;
}

/**
 * The Wi-Fi, from `dumpsys wifi`, for the Android versions that have
 * no `cmd wifi`.
 *
 * The service prints the same facts on one line:
 *
 *     mWifiInfo SSID: MyNet, BSSID: aa:bb:cc:dd:ee:ff, RSSI: -55, ...
 */
export function parseDumpsysWifi(output: string): WifiInfo {
  const info: WifiInfo = {
    enabled: null,
    ssid: null,
    bssid: null,
    rssi: null,
    linkSpeed: null,
    frequency: null,
    band: null,
    state: null,
    supplicantState: null,
    standard: null,
  };
  if (/Wi-Fi is enabled|mWifiEnabled=true|Wifi is enabled/i.test(output)) {
    info.enabled = true;
  }
  if (/Wi-Fi is disabled|mWifiEnabled=false|Wifi is disabled/i.test(output)) {
    info.enabled = false;
  }
  const line = output.match(/mWifiInfo\s+(.+)/);
  const source = line?.[1] ?? "";
  const field = (name: string) => source.match(new RegExp(`${name}:\\s*([^,]+)`))?.[1]?.trim();
  info.ssid = field("SSID") ?? null;
  info.bssid = field("BSSID") ?? null;
  info.rssi = field("RSSI") ? Number(field("RSSI")) : null;
  info.linkSpeed = field("linkSpeed") ?? null;
  info.frequency = field("Frequency") ?? null;
  info.band = field("Band") ?? null;
  info.supplicantState = field("Supplicant state") ?? null;
  info.standard = field("Wi-Fi standard") ?? null;
  const networkId = output.match(/NetworkInfo:\s*type:\s*WIFI\[\], state:\s*([^,\s]+)/);
  if (networkId) info.state = networkId[1];
  return info;
}

/** The Bluetooth radio's own report. */
export interface BluetoothInfo {
  /** Is the radio on? */
  enabled: boolean | null;
  /** The adapter's name. */
  name: string | null;
  /** The adapter's address. */
  address: string | null;
  /** The state, e.g. "ON" or "OFF". */
  state: string | null;
}

/**
 * The Bluetooth radio, from `dumpsys bluetooth_manager`.
 *
 * The dump has had several shapes over the years, so every fact is
 * looked for in every place it has lived:
 *
 *     Bluetooth Status: enabled
 *     State: ON
 *     Name: Pixel 6
 *     Address: AA:BB:CC:DD:EE:FF
 */
export function parseBluetoothStatus(output: string): BluetoothInfo {
  const info: BluetoothInfo = { enabled: null, name: null, address: null, state: null };
  const status = output.match(/Bluetooth Status:\s*(\w+)/);
  if (status) info.enabled = status[1].toLowerCase() === "enabled";
  const enabled = output.match(/^Enabled:\s*(true|false)/m);
  if (enabled) info.enabled = enabled[1] === "true";
  const state = output.match(/^State:\s*(\w+)/m);
  if (state) info.state = state[1];
  const name = output.match(/^Name:\s*(.+)$/m);
  if (name) info.name = name[1].trim();
  const address = output.match(/^Address:\s*(\S+)/m);
  if (address) info.address = address[1];
  const on = output.match(/^state:\s*ON$/m);
  if (on) info.enabled = true;
  return info;
}

/** The phone as the host sees it over USB. */
export interface UsbInfo {
  /** The vendor id, e.g. "18d1". */
  vendorId: string | null;
  /** The product id, e.g. "4ee7". */
  productId: string | null;
  /** The USB version, e.g. "2.00". */
  version: string | null;
  /** The negotiated speed, e.g. "480Mbps". */
  speed: string | null;
  /** The maximum the cable and the port allow. */
  maxSpeed: string | null;
  /** The bus the device sits on. */
  bus: string | null;
  /** The device's class, e.g. "0x08". */
  deviceClass: string | null;
  /** The interfaces the device exposes. */
  interfaces: { number: string; class: string; subclass: string; protocol: string }[];
}

/**
 * The USB descriptors, from `dumpsys usb`.
 *
 * The service prints one line per device:
 *
 *     Device 1: Vendor ID: 18d1, Product ID: 4ee7, Version: 2.00, Class: 0x00, MaxPower: 504mA, Current Speed: 480Mbps, Configuration: 1, Interface: 0, Interface Number: 0, Interface Class: 0x08, Interface Subclass: 0x06, Interface Protocol: 0x50
 */
export function parseUsbDescriptors(output: string): UsbInfo {
  const info: UsbInfo = {
    vendorId: null,
    productId: null,
    version: null,
    speed: null,
    maxSpeed: null,
    bus: null,
    deviceClass: null,
    interfaces: [],
  };
  const line = output.match(/Device \d+:(.+)/);
  const source = line?.[1] ?? "";
  const field = (name: string) =>
    source.match(new RegExp(`${name}:\\s*([^,]+)`))?.[1]?.trim() ?? null;
  info.vendorId = field("Vendor ID");
  info.productId = field("Product ID");
  info.version = field("Version");
  info.speed = field("Current Speed");
  info.maxSpeed = field("Max Speed");
  info.bus = field("Bus");
  info.deviceClass = field("Class");
  const interfaceNumber = field("Interface Number");
  const interfaceClass = field("Interface Class");
  const interfaceSubclass = field("Interface Subclass");
  const interfaceProtocol = field("Interface Protocol");
  if (interfaceNumber !== null) {
    info.interfaces.push({
      number: interfaceNumber,
      class: interfaceClass ?? "",
      subclass: interfaceSubclass ?? "",
      protocol: interfaceProtocol ?? "",
    });
  }
  return info;
}

/**
 * The DNS servers, from the properties.
 *
 * The nameserver property has held one address and then two, so both
 * are read:
 *
 *     getprop net.dns1
 *     getprop net.dns2
 */
export function parseDnsServers(output: string): string[] {
  const servers: string[] = [];
  for (const line of output.split("\n")) {
    const value = line.trim();
    if (!value || value === "unknown") continue;
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(value) && !value.includes(":")) continue;
    if (!servers.includes(value)) servers.push(value);
  }
  return servers;
}

/**
 * The routes, from `ip route`.
 *
 *     default via 192.168.1.1 dev wlan0 proto static
 *     192.168.1.0/24 dev wlan0 proto kernel scope link src 192.168.1.5
 */
export function parseRoutes(output: string): { destination: string; via: string | null; device: string | null }[] {
  const routes: { destination: string; via: string | null; device: string | null }[] = [];
  for (const line of output.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(/\s+/);
    const destination = parts[0];
    if (!destination) continue;
    const via = trimmed.match(/\bvia\s+(\S+)/)?.[1] ?? null;
    const device = trimmed.match(/\bdev\s+(\S+)/)?.[1] ?? null;
    routes.push({ destination, via, device });
  }
  return routes;
}

/**
 * Is the airplane mode on?
 *
 * The setting is a plain "1" or "0", and it is the same on every
 * Android version.
 */
export function parseAirplaneMode(value: string): boolean {
  return value.trim() === "1";
}

/**
 * The commands that switch the airplane mode.
 *
 * Android 11 and newer have a command for it. Older versions need the
 * setting and the broadcast, and the broadcast is protected — so the
 * tool tries the command first and falls back, and reports honestly
 * when the fallback does not work.
 */
export function airplaneModeCommands(on: boolean): string[][] {
  const state = on ? "enable" : "disable";
  return [
    ["cmd", "connectivity", "airplane-mode", state],
    [
      "sh",
      "-c",
      `settings put global airplane_mode_on ${on ? 1 : 0}; am broadcast -a android.intent.action.AIRPLANE_MODE --ez state ${on}`,
    ],
  ];
}

/** The commands that switch the other radios. */
export function radioCommands(radio: "wifi" | "data", on: boolean): string[][] {
  return [["svc", radio, on ? "enable" : "disable"]];
}

/** Is the phone's mobile data on? */
export function parseMobileDataState(output: string): boolean | null {
  const match = output.match(/mDataConnectionState\s*=\s*(\d+)/);
  if (match) return Number(match[1]) === 2;
  const enabled = output.match(/mDataEnabled\s*=\s*(true|false)/);
  if (enabled) return enabled[1] === "true";
  return null;
}
