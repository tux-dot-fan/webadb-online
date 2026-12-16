// The battery doctor's parsing.
//
// The numbers come from `dumpsys battery`, the ranking from
// `dumpsys batterystats --charged`, and the wear from the power
// supply class, which needs root.
//
// Run: npx tsx lib/tools/battery.test.ts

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
} from "./battery";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

const DUMP = [
  "Current Battery Service state:",
  "  AC powered: false",
  "  USB powered: true",
  "  Wireless powered: false",
  "  Max charging current: 500000",
  "  status: 2",
  "  health: 2",
  "  present: true",
  "  level: 85",
  "  scale: 100",
  "  voltage: 4321",
  "  temperature: 305",
  "  technology: Li-ion",
  "  charge counter: 3200000",
  "  charge full: 3400000",
  "  charge full design: 3500000",
  "  current now: -150000",
].join("\n");

console.log("the battery's numbers");

{
  const info = parseBatteryDump(DUMP);
  ok(info.level === 85, "the level is read", String(info.level));
  ok(info.scale === 100, "the scale is read");
  ok(info.voltage === 4321, "the voltage is read");
  ok(info.temperature === 30.5, "the temperature is in degrees", String(info.temperature));
  ok(info.technology === "Li-ion", "the chemistry is read");
  ok(info.status === 2, "the status is read");
  ok(info.health === 2, "the health is read");
  ok(info.chargeCounter === 3200000, "the charge counter is read");
  ok(info.chargeFull === 3400000, "the full charge is read");
  ok(info.chargeFullDesign === 3500000, "the design capacity is read");
  ok(info.currentNow === -150000, "the current is read");
  ok(info.usbPowered, "the USB charger is read");
  ok(!info.acPowered, "the wall charger is not");
  ok(info.plugged, "a plugged charger is plugged");
}

console.log("the codes, in words");

{
  ok(healthLabel(2) === "good", "good");
  ok(healthLabel(3) === "overheat", "overheat");
  ok(healthLabel(4) === "dead", "dead");
  ok(healthLabel(7) === "cold", "cold");
  ok(healthLabel(null) === null, "an unknown code has no name");
  ok(statusLabel(2) === "charging", "charging");
  ok(statusLabel(3) === "discharging", "discharging");
  ok(statusLabel(5) === "full", "full");
  ok(statusLabel(null) === null, "an unknown code has no name");
}

console.log("the wear");

{
  const wear = stateOfHealth(3400000, 3500000);
  ok(wear !== null && Math.abs(wear - 97.14) < 0.01, "the wear is worked out", String(wear));
  ok(stateOfHealth(null, 3500000) === null, "no full charge means no wear");
  ok(stateOfHealth(3400000, 0) === null, "no design capacity means no wear");
}

console.log("the ranking");

{
  const output = [
    "Statistics since last charge:",
    "  Screen on: 12m 3s",
    "  Estimated power use:",
    "    Uid 10123 com.example.game: 14.20%",
    "    com.example.app: 2.50%",
    "    Uid 1000 com.android.systemui 0.85%",
    "  App standby:",
    "    com.example.idle 0.10%",
  ].join("\n");
  const ranking = parsePowerRanking(output);
  ok(ranking.length === 3, "the three entries are read", String(ranking.length));
  ok(ranking[0].package === "com.example.game", "the worst one is first");
  ok(ranking[0].percent === 14.2, "its share is read");
  ok(ranking[0].uid === 10123, "its user id is read");
  ok(ranking[1].package === "com.example.app", "the second is right");
  ok(ranking[2].uid === 1000, "the user id is read in the third shape");

  const none = parsePowerRanking("Statistics since last charge:\n  Screen on: 1m\n");
  ok(none.length === 0, "a dump with no section has no ranking");
}

console.log("the fake low battery");

{
  const commands = lowBatteryCommands(5);
  ok(commands.length === 6, "there are six commands", String(commands.length));
  ok(
    commands[0].join(" ") === "dumpsys battery unplug",
    "the charger is unplugged first",
    commands[0].join(" "),
  );
  ok(
    commands[1].join(" ") === "dumpsys battery set level 5",
    "the level is set",
    commands[1].join(" "),
  );
  ok(
    commands[2].join(" ") === "dumpsys battery set status 3",
    "the phone is told it is discharging",
  );
  ok(
    commands[3].join(" ") === "dumpsys battery set ac 0" &&
      commands[4].join(" ") === "dumpsys battery set usb 0",
    "the chargers are switched off",
  );
  ok(
    batteryRestoreCommands()[0].join(" ") === "dumpsys battery reset",
    "the battery goes back as it was",
  );
}

console.log("the charge limit");

{
  ok(parseChargeLimit("70\n") === 70, "the limit is read");
  ok(parseChargeLimit("") === null, "an empty file has no limit");
  ok(parseChargeLimit("120") === null, "a number that makes no sense is refused");

  const commands = chargeLimitCommands(80);
  ok(
    commands[0].join(" ").includes(BATTERY_PATHS.chargeLimit),
    "the limit file is written",
  );
  ok(
    commands[0].join(" ").includes("80"),
    "the number is the limit",
  );
  ok(
    commands[1].join(" ").includes("cat"),
    "the limit is read back",
  );

  ok(
    isMissingFileError("cat: /sys/...: No such file or directory"),
    "a missing file is recognised",
  );
  ok(
    !isMissingFileError("Permission denied"),
    "a permission problem is not a missing file",
  );
  ok(
    isPermissionError("echo: write error: Permission denied"),
    "a permission problem is recognised",
  );
  ok(
    cycleCountCommand().join(" ") === `cat ${BATTERY_PATHS.cycleCount}`,
    "the cycle count is read from the power supply class",
  );
}

if (failures > 0) {
  console.error(`\n${failures} battery check(s) failed`);
  process.exit(1);
}
console.log("\nAll battery checks passed.");
