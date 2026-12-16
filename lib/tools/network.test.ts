// The network tools' parsing.
//
// The phone prints these facts in several different shapes, and
// Android changes the shape between versions, so each parser has to
// accept more than one.
//
// Run: npx tsx lib/tools/network.test.ts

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
} from "./network";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

console.log("the addresses");

{
  const output = [
    "1: lo    inet 127.0.0.1/8 scope host lo\\       valid_lft forever preferred_lft forever",
    "2: wlan0 inet 192.168.1.5/24 brd 192.168.1.255 scope global wlan0\\       valid_lft forever preferred_lft forever",
    "3: wlan0 inet6 fe80::1234/64 scope link \\       valid_lft forever preferred_lft forever",
    "4: rmnet0 inet 10.42.0.7/24 scope global rmnet0\\       valid_lft forever preferred_lft forever",
  ].join("\n");
  const interfaces = parseIpAddr(output);
  ok(interfaces.length === 3, "every interface is found", String(interfaces.length));
  ok(interfaces[0].name === "lo", "the loopback is first");
  ok(interfaces[0].addresses[0].address === "127.0.0.1", "the address is read");
  ok(interfaces[0].addresses[0].prefix === "8", "the prefix is read");
  ok(interfaces[0].addresses[0].family === "inet", "the family is read");
  const wlan = interfaces[1];
  ok(wlan.name === "wlan0", "the wireless is found");
  ok(wlan.addresses.length === 2, "both of its addresses are there");
  ok(wlan.addresses[1].family === "inet6", "the IPv6 address is there");
  ok(wlan.addresses[1].address === "fe80::1234", "the IPv6 address is read");
}

console.log("the link layer");

{
  const output = [
    "1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000\\    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00",
    "2: wlan0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc mq state UP mode DORMANT group default qlen 1000\\    link/ether 3a:11:22:33:44:55 brd ff:ff:ff:ff:ff:ff",
    "3: rmnet0: <POINTOPOINT,MULTICAST,NOARP> mtu 1500 qdisc noqueue state DOWN mode DEFAULT group default qlen 1000\\    link/ether 02:00:00:00:00:00 brd ff:ff:ff:ff:ff:ff",
  ].join("\n");
  const interfaces = parseIpLink(output);
  ok(interfaces.length === 3, "every interface is found");
  ok(interfaces[0].up, "the loopback is up");
  ok(interfaces[1].up, "the wireless is up");
  ok(interfaces[1].state === "UP", "the state is read");
  ok(!interfaces[2].up, "a down interface is not up");
  ok(interfaces[2].state === "DOWN", "a down interface's state is read");
}

console.log("the Wi-Fi, the new way");

{
  const output = [
    "Wifi is enabled",
    "Wifi is connected",
    "NetworkInfo: type: WIFI[], state: CONNECTED/CONNECTED, redacted: false, metered: false, isValidated: true",
    "WifiInfo: SSID: MyNet, BSSID: aa:bb:cc:dd:ee:ff, MAC: 3a:11:22:33:44:55, Supplicant state: COMPLETED, Wi-Fi standard: 6, RSSI: -55, linkSpeed: 866Mbps, txLinkSpeed: 866Mbps, Frequency: 5180MHz, Band: 5GHz, netId: 3",
  ].join("\n");
  const info = parseWifiStatus(output);
  ok(info.enabled === true, "the radio is on");
  ok(info.ssid === "MyNet", "the network name is read", String(info.ssid));
  ok(info.bssid === "aa:bb:cc:dd:ee:ff", "the access point is read");
  ok(info.rssi === -55, "the signal is read", String(info.rssi));
  ok(info.linkSpeed === "866Mbps", "the link speed is read");
  ok(info.frequency === "5180MHz", "the frequency is read");
  ok(info.band === "5GHz", "the band is read");
  ok(info.supplicantState === "COMPLETED", "the supplicant state is read");
  ok(info.standard === "6", "the standard is read");
}

console.log("the Wi-Fi, the old way");

{
  const output = [
    "Wi-Fi is enabled",
    "NetworkInfo: type: WIFI[], state: CONNECTED/CONNECTED, redacted: false",
    "mWifiInfo SSID: OldNet, BSSID: 11:22:33:44:55:66, RSSI: -70, linkSpeed: 72Mbps, Frequency: 2412MHz, Supplicant state: COMPLETED",
  ].join("\n");
  const info = parseDumpsysWifi(output);
  ok(info.enabled === true, "the radio is on");
  ok(info.ssid === "OldNet", "the network name is read", String(info.ssid));
  ok(info.rssi === -70, "the signal is read");
  ok(info.linkSpeed === "72Mbps", "the link speed is read");
  ok(info.state === "CONNECTED/CONNECTED", "the state is read", String(info.state));
  ok(info.frequency === "2412MHz", "the frequency is read");

  const off = parseDumpsysWifi("Wi-Fi is disabled\n");
  ok(off.enabled === false, "a radio that is off is off");
}

console.log("the Bluetooth radio");

{
  const output = [
    "Bluetooth Status: enabled",
    "State: ON",
    "Name: Pixel 6",
    "Address: AA:BB:CC:DD:EE:FF",
  ].join("\n");
  const info = parseBluetoothStatus(output);
  ok(info.enabled === true, "the radio is on");
  ok(info.state === "ON", "the state is read");
  ok(info.name === "Pixel 6", "the name is read");
  ok(info.address === "AA:BB:CC:DD:EE:FF", "the address is read");

  const older = parseBluetoothStatus("Enabled: false\n");
  ok(older.enabled === false, "the older shape is read");
  const none = parseBluetoothStatus("nothing useful here");
  ok(none.enabled === null, "a dump that says nothing is not a state");
}

console.log("the USB descriptors");

{
  const output = [
    "Device 1: Vendor ID: 18d1, Product ID: 4ee7, Version: 2.00, Class: 0x00, Subclass: 0x00, Protocol: 0x00, MaxPower: 504mA, Current Speed: 480Mbps, Configuration: 1, Interface: 0, Interface Number: 0, Interface Class: 0x08, Interface Subclass: 0x06, Interface Protocol: 0x50",
  ].join("\n");
  const info = parseUsbDescriptors(output);
  ok(info.vendorId === "18d1", "the vendor id is read");
  ok(info.productId === "4ee7", "the product id is read");
  ok(info.version === "2.00", "the version is read");
  ok(info.speed === "480Mbps", "the speed is read");
  ok(info.interfaces.length === 1, "the interface is read");
  ok(info.interfaces[0].class === "0x08", "the interface class is read");
  ok(info.interfaces[0].protocol === "0x50", "the interface protocol is read");
}

console.log("the DNS servers");

{
  const output = ["192.168.1.1", "8.8.8.8", "", "unknown"].join("\n");
  const servers = parseDnsServers(output);
  ok(servers.length === 2, "only the addresses are kept", String(servers.length));
  ok(servers[0] === "192.168.1.1", "the first is right");
  ok(servers[1] === "8.8.8.8", "the second is right");
  ok(parseDnsServers("").length === 0, "no servers is an empty list");
}

console.log("the routes");

{
  const output = [
    "default via 192.168.1.1 dev wlan0 proto static",
    "192.168.1.0/24 dev wlan0 proto kernel scope link src 192.168.1.5",
  ].join("\n");
  const routes = parseRoutes(output);
  ok(routes.length === 2, "both routes are read");
  ok(routes[0].destination === "default", "the default route is read");
  ok(routes[0].via === "192.168.1.1", "the gateway is read");
  ok(routes[0].device === "wlan0", "the interface is read");
  ok(routes[1].via === null, "a route without a gateway has none");
}

console.log("the switches");

{
  ok(parseAirplaneMode("1") === true, "the airplane mode is on");
  ok(parseAirplaneMode("0") === false, "the airplane mode is off");
  ok(parseAirplaneMode("") === false, "an empty setting is off");

  const on = airplaneModeCommands(true);
  ok(
    on[0].join(" ") === "cmd connectivity airplane-mode enable",
    "the command comes first",
    on[0].join(" "),
  );
  ok(
    on[1].join(" ").includes("settings put global airplane_mode_on 1"),
    "the fallback sets the property",
  );
  ok(
    on[1].join(" ").includes("android.intent.action.AIRPLANE_MODE"),
    "the fallback sends the broadcast",
  );
  const off = airplaneModeCommands(false);
  ok(
    off[0].join(" ") === "cmd connectivity airplane-mode disable",
    "the command turns it off",
  );
  ok(
    off[1].join(" ").includes("airplane_mode_on 0"),
    "the fallback clears the property",
  );

  ok(
    radioCommands("wifi", false)[0].join(" ") === "svc wifi disable",
    "the Wi-Fi switch",
  );
  ok(
    radioCommands("data", true)[0].join(" ") === "svc data enable",
    "the mobile data switch",
  );

  ok(parseMobileDataState("mDataConnectionState=2") === true, "data is connected");
  ok(parseMobileDataState("mDataConnectionState=0") === false, "data is not connected");
  ok(parseMobileDataState("mDataEnabled=true") === true, "the other shape is read");
}

if (failures > 0) {
  console.error(`\n${failures} network check(s) failed`);
  process.exit(1);
}
console.log("\nAll network checks passed.");
