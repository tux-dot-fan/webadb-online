import type { NetMessages } from "@/lib/tools/messages/types";

export const networkToolsEn: NetMessages = {
  features: [
    "Every address, route and DNS server",
    "The Wi-Fi and the Bluetooth radio, as the phone sees them",
    "Airplane mode and mobile data, switched and read back",
    "A packet capture, taken on the phone",
  ],
  metaTitle: "Turn off Wi-Fi and mobile data from your computer",
  metaDescription:
    "Read a phone's addresses, DNS servers, Wi-Fi and Bluetooth, switch the airplane mode, the mobile data and the Wi-Fi, capture packets with tcpdump and inspect the USB link — over USB, from a browser.",
  title: "Network tools",
  lead: "Everything the phone knows about its own network, and the switches that change it. The catch is worth saying up front: a browser cannot open a socket, so this reads and configures the phone's interfaces — it cannot act as a network client.",
  badges: {
    caution: "The switches change the phone, not the browser",
    readOnly: "Reading changes nothing",
    reversible: "Every switch is read back after it is set",
  },
  warning: {
    heading: "Turning the radios off is not a toy",
    body: "Switching off the mobile data or putting the phone into airplane mode can break the call that is ringing, drop the tethering, and leave the phone unable to reach anything until you put it back. The tool reads the state back after every switch, so you always see what the phone actually did.",
    items: [
      "Airplane mode on Android 11 and newer is refused when the telephony stack owns it.",
      "Switching the mobile data off does not stop an upload over Wi-Fi. They are separate switches.",
      "The airplane-mode fallback writes a protected setting and often fails. When it does, the tool says so.",
    ],
  },
  how: {
    heading: "How it works",
    lead: "Three panels, and one honest limit.",
    steps: [
      {
        title: "Read",
        body: "The addresses, the routes, the DNS servers, the Wi-Fi and the Bluetooth radio, and the USB descriptors the host sees. Every one of them comes from a standard command.",
      },
      {
        title: "Switch",
        body: "Airplane mode, the mobile data and the Wi-Fi. Each switch is written, then read back, and the result is the phone's own answer rather than the tool's assumption.",
      },
      {
        title: "Capture",
        body: "tcpdump runs on the phone and writes a capture file into the shell's own directory. The browser pulls it back over the same USB link it is already using.",
      },
    ],
  },
  info: {
    heading: "What the phone knows",
    lead: "The inventory, read with the standard commands.",
    read: "Read the network",
    reading: "Reading…",
    addresses: "Addresses",
    mac: "Hardware address",
    dns: "DNS servers",
    wifi: "The Wi-Fi radio",
    wifiSsid: "Network",
    wifiBssid: "Access point",
    wifiSignal: "Signal",
    wifiSpeed: "Link speed",
    wifiFrequency: "Frequency",
    wifiState: "State",
    noWifi: "The Wi-Fi radio is off, or the phone does not say.",
    bluetooth: "The Bluetooth radio",
    bluetoothState: "State",
    bluetoothName: "Name",
    noBluetooth: "The phone does not report a Bluetooth radio.",
    failed: "The phone refused to answer.",
  },
  toggles: {
    heading: "The switches",
    lead: "Each one is written, then read back. What you see is what the phone did.",
    airplane: "Airplane mode",
    airplaneState: "State",
    mobileData: "Mobile data",
    dataState: "State",
    wifi: "Wi-Fi",
    wifiState: "State",
    apply: "Switch it",
    applying: "Switching…",
    applied: "The phone accepted it.",
    failed: "The phone refused.",
    needsRoot: "This needs root on this phone.",
    noAirplane: "The phone does not report an airplane mode.",
  },
  capture: {
    heading: "The capture",
    lead: "tcpdump, on the phone, writing a file the browser pulls back.",
    start: "Start the capture",
    stop: "Stop",
    capturing: "Capturing…",
    seconds: "Seconds",
    saved: "The capture is on the phone.",
    failed: "The capture failed.",
    noTcpdump: "This phone has no tcpdump, so there is nothing to capture with.",
    needsRoot: "Capturing needs a permission the shell often does not have.",
    pull: "Download the capture",
    size: "Size",
    noPackets: "Nothing was captured.",
  },
  host: {
    heading: "The USB link",
    lead: "The phone as the computer sees it, and the identity it reports.",
    serial: "Serial",
    model: "Model",
    product: "Product",
    device: "Device",
    speed: "Speed",
    usb: "USB",
    features: "Features",
    unknown: "The phone did not say.",
  },
  limits: {
    heading: "What this can and cannot do",
    lead: "The browser is the limit, and it is a real one.",
    items: [
      {
        title: "It cannot open a socket",
        body: "A browser cannot make a raw network connection, so webadb cannot act as a network client. It reads and configures the phone's own interfaces, which is a different thing entirely.",
      },
      {
        title: "Airplane mode may be refused",
        body: "From Android 11 the telephony stack can keep the radio up, and the command comes back with an error. The fallback writes a protected setting and a protected broadcast, which usually fails too.",
      },
      {
        title: "tcpdump is often not there",
        body: "Most modern Android builds do not ship it, and where it does exist the shell often lacks the permission to capture. The tool checks before it offers the button.",
      },
      {
        title: "Mobile data and Wi-Fi are separate",
        body: "Switching the mobile data off does not stop an upload over Wi-Fi, and switching the Wi-Fi off does not stop the mobile data. They are two switches and they do two things.",
      },
      {
        title: "Nothing here changes the phone's configuration",
        body: "The tool reads the addresses; it does not give the phone a new address, a new route or a new DNS server. Those need the phone's own settings screen.",
      },
    ],
  },
  faq: {
    heading: "Questions",
    lead: "The things people ask when they want to know what the phone is really doing.",
    items: [
      {
        q: "Can this tool make my phone send a request?",
        a: "No. A browser cannot open a raw socket, so webadb cannot act as a network client. It reads and configures the phone's interfaces.",
      },
      {
        q: "Why is there no tcpdump button on my phone?",
        a: "Because the phone has no tcpdump. Most modern Android builds do not ship it, and where it does exist the shell often lacks the permission to capture. The tool checks first and says which of the two it is.",
      },
      {
        q: "Does turning mobile data off stop the Wi-Fi uploads too?",
        a: "No. They are separate switches. Turning off the mobile data stops the cellular radio; the Wi-Fi keeps working.",
      },
      {
        q: "Can I change the phone's IP address from my computer?",
        a: "No. It reads the address, the routes and the DNS servers. Giving the phone a new address is the phone's own settings screen, or root.",
      },
    ],
  },
  closing: {
    heading: "Try it",
    body: "Read what the phone knows about its network, then switch something and watch it take effect.",
    primary: "Open the tool",
    secondary: "All tools",
  },
};

/**
 * The name, the summary and the short navigation label.
 *
 * They live here rather than in the merge script, so that the
 * script needs no table of tools.
 */
export const index = {
  name: "Network tools",
  summary: "Switch the radios on the phone from your computer.",
  short: "Network tools",
};
