// webadb is a USB-only tool. That has to stay true in the code, not
// just in the copy.
//
// The landing page used to offer a "Connect over Wi-Fi" dialog that
// asked for an IP address and a port. It was built on Chrome's Direct
// Sockets API, which needs a feature flag that no stable browser
// ships with, so on a normal Chrome the button could never work. A
// button that cannot work is worse than no button, so it was pulled.
//
// Two things have to hold:
//   1. No UI offers a wireless connection, and the copy says plainly
//      that a USB cable is required.
//   2. No dead transport code is left behind pretending otherwise —
//      the TCP path could not be exercised by anyone, so shipping it
//      would only invite someone to wire it back up.
//
// Run: npx tsx lib/usb-only.test.ts

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { TOOLS } from "./tools/registry";

const root = join(__dirname, "..");

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

const hero = readFileSync(join(root, "components", "LandingHero.tsx"), "utf-8");
const client = readFileSync(join(root, "lib", "adb-client.ts"), "utf-8");
const layout = readFileSync(join(root, "app", "(app)", "layout.tsx"), "utf-8");

// ---- 1. The UI does not offer a wireless connection.
ok(
  !/Connect over Wi-Fi|Wi-Fi ADB|Direct Sockets|openTCPSocket/i.test(hero),
  "the landing page offers no wireless connection",
);
ok(
  !/connect-callout-wifi-btn|wifi-setup-modal|wifi-modal-/i.test(
    readFileSync(join(root, "app", "globals.css"), "utf-8"),
  ),
  "the stylesheet has no rules for the removed Wi-Fi dialog",
);

// ---- 2. The copy states the requirement, in every language.
const USB_KEY =
  "A {0} is required. Plug your phone into the computer and tap Connect above — webadb talks to your phone over USB only, there is no wireless connection.";
ok(hero.includes(USB_KEY), "the landing page states the USB requirement");
for (const loc of ["en", "zh-CN", "ja", "ko", "ru", "es", "pt-BR", "de"]) {
  const table = readFileSync(join(root, "lib", "i18n", "messages", `${loc}.ts`), "utf-8");
  ok(table.includes(USB_KEY), `the ${loc} table has the USB requirement`);
}
ok(
  layout.includes("Connects over a USB cable"),
  "the meta description says the connection is a USB cable",
);

// ---- 3. No dead transport code is left behind.
ok(
  !/connectOverTcp|enableWifiAdb|disableWifiAdb|watchTcpDisconnect|getDeviceIp/.test(
    client,
  ),
  "the ADB client has no wireless transport methods",
);
ok(
  !existsSync(join(root, "lib", "adb-daemon-tcp.ts")),
  "the TCP transport module is gone",
);

// ---- 4. The public copy does not promise a Wi-Fi panel that is not there.
const postsDir = join(root, "blog", "source", "_posts");
const offenders: string[] = [];
for (const file of readdirSync(postsDir)) {
  if (!file.endsWith(".md")) continue;
  const text = readFileSync(join(postsDir, file), "utf-8");
  if (/Wi-Fi ADB panel exists|Wi-Fi ADB panel works/i.test(text)) offenders.push(file);
}
ok(
  offenders.length === 0,
  offenders.length === 0
    ? "no blog post claims a working Wi-Fi panel"
    : `blog posts claiming a working Wi-Fi panel: ${offenders.join(", ")}`,
);

// ---- 5. The AI-facing surface says the same thing.
for (const file of ["llms.txt", "llms-full.txt"]) {
  const text = readFileSync(join(root, "public", file), "utf-8");
  ok(text.includes("A USB cable is required"), `${file} states the USB requirement`);
  ok(!/Wi-Fi ADB enable/.test(text), `${file} does not list a Wi-Fi feature`);
}

// ---- 6. The AI-facing surface lists every tool.
//
// An llms.txt that lists six of the eleven tools is worse than one
// that lists none: it is the file a crawler reads to decide what the
// site has, and a tool it does not mention is a tool it will never
// quote. The paths come from the registry, so the two cannot drift.
for (const file of ["llms.txt", "llms-full.txt"]) {
  const text = readFileSync(join(root, "public", file), "utf-8");
  for (const tool of TOOLS) {
    ok(
      text.includes(tool.path),
      `${file} lists ${tool.id}`,
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} USB-only check(s) failed`);
  process.exit(1);
}
console.log("\nAll USB-only checks passed.");
