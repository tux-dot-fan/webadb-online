/**
 * The battery doctor.
 *
 * The battery's own numbers come from `dumpsys battery`, which is
 * cheap and needs no root. The things that need root are the ones
 * worth knowing: the cycle count, the design capacity, and the charge
 * limit — all of which live in the power supply class, and the
 * charge limit only exists if the phone's maker put the kernel's
 * charge-control module on it.
 *
 * The fake low battery is `dumpsys battery set level`, which the
 * platform offers on every phone. It makes the phone *say* it is
 * nearly empty. It does not stop the battery from charging, and it
 * does not change the hardware.
 */

/** The battery's own report. */
export interface BatteryInfo {
  /** The charge, as a percentage. */
  level: number | null;
  /** The scale the level is measured on, usually 100. */
  scale: number | null;
  /** The voltage, in millivolts. */
  voltage: number | null;
  /** The temperature, in degrees. */
  temperature: number | null;
  /** The chemistry, e.g. "Li-ion". */
  technology: string | null;
  /** The charging state, as the platform's code. */
  status: number | null;
  /** The health, as the platform's code. */
  health: number | null;
  /** The charge counter, in microamp-hours. */
  chargeCounter: number | null;
  /** The full charge, in microamp-hours. */
  chargeFull: number | null;
  /** The design capacity, in microamp-hours. */
  chargeFullDesign: number | null;
  /** The current, in microamperes. Negative means discharging. */
  currentNow: number | null;
  /** Is the charger plugged in? */
  plugged: boolean;
  /** Is it the USB charger? */
  usbPowered: boolean;
  /** Is it the wall charger? */
  acPowered: boolean;
  /** Is it the wireless charger? */
  wirelessPowered: boolean;
}

/** The health, in words. */
export function healthLabel(code: number | null): string | null {
  switch (code) {
    case 1:
      return "unknown";
    case 2:
      return "good";
    case 3:
      return "overheat";
    case 4:
      return "dead";
    case 5:
      return "over voltage";
    case 6:
      return "unspecified failure";
    case 7:
      return "cold";
    default:
      return null;
  }
}

/** The charging state, in words. */
export function statusLabel(code: number | null): string | null {
  switch (code) {
    case 1:
      return "unknown";
    case 2:
      return "charging";
    case 3:
      return "discharging";
    case 4:
      return "not charging";
    case 5:
      return "full";
    default:
      return null;
  }
}

/**
 * The battery, from `dumpsys battery`.
 *
 * The service prints one fact per line:
 *
 *     level: 85
 *     temperature: 305
 *     health: 2
 *
 * The temperature is in tenths of a degree, so 305 is 30.5 degrees.
 */
export function parseBatteryDump(output: string): BatteryInfo {
  const info: BatteryInfo = {
    level: null,
    scale: null,
    voltage: null,
    temperature: null,
    technology: null,
    status: null,
    health: null,
    chargeCounter: null,
    chargeFull: null,
    chargeFullDesign: null,
    currentNow: null,
    plugged: false,
    usbPowered: false,
    acPowered: false,
    wirelessPowered: false,
  };
  const number = (name: string) => {
    const match = output.match(new RegExp(`^\\s*${name}:\\s*(-?\\d+)`, "m"));
    return match ? Number(match[1]) : null;
  };
  const flag = (name: string) => {
    const match = output.match(new RegExp(`^\\s*${name}:\\s*(true|false)`, "m"));
    return match ? match[1] === "true" : false;
  };

  info.level = number("level");
  info.scale = number("scale");
  info.voltage = number("voltage");
  const temperature = number("temperature");
  info.temperature = temperature === null ? null : temperature / 10;
  info.status = number("status");
  info.health = number("health");
  info.chargeCounter = number("charge counter");
  info.chargeFull = number("charge full");
  info.chargeFullDesign = number("charge full design");
  info.currentNow = number("current now");
  info.usbPowered = flag("USB powered");
  info.acPowered = flag("AC powered");
  info.wirelessPowered = flag("Wireless powered");
  info.plugged = info.usbPowered || info.acPowered || info.wirelessPowered;

  const technology = output.match(/^\s*technology:\s*(.+)$/m);
  if (technology) info.technology = technology[1].trim();
  return info;
}

/**
 * The state of health, as a percentage of the design capacity.
 *
 * The full charge divided by the design capacity, which is the only
 * way to know how worn the cells are. Both numbers come from the
 * power supply class and need root.
 */
export function stateOfHealth(chargeFull: number | null, design: number | null): number | null {
  if (!chargeFull || !design || design <= 0) return null;
  return (chargeFull / design) * 100;
}

/** One app's share of the battery. */
export interface PowerEntry {
  /** The package. */
  package: string;
  /** The user id, when the dump gives one. */
  uid: number | null;
  /** The estimated share, as a percentage. */
  percent: number | null;
}

/**
 * The drain ranking, from `dumpsys batterystats --charged`.
 *
 * The dump has an "Estimated power use" section, and its lines have
 * taken a few shapes:
 *
 *     Uid 1000 com.android.systemui: 0.85%
 *     com.example.app: 2.50%
 *
 * All three are read. A dump without that section has no ranking to
 * give, and the tool says so rather than inventing one.
 */
export function parsePowerRanking(output: string): PowerEntry[] {
  const entries: PowerEntry[] = [];
  let inSection = false;
  for (const line of output.split("\n")) {
    if (/Estimated power use/i.test(line)) {
      inSection = true;
      continue;
    }
    if (!inSection) continue;
    // The section ends at the next blank-line-separated heading.
    if (/^\s{0,4}[A-Z][A-Za-z ]+:\s*$/.test(line) && !/Uid /.test(line)) {
      if (entries.length > 0) break;
      continue;
    }
    const match = line.match(
      /^\s*(?:Uid\s+(\d+)\s+)?([A-Za-z][\w.]*)\s*[:\s]\s*([\d.]+)\s*%\s*$/,
    );
    if (!match) continue;
    entries.push({
      uid: match[1] ? Number(match[1]) : null,
      package: match[2],
      percent: Number(match[3]),
    });
  }
  return entries.sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0));
}

/**
 * The commands that make the phone say it is nearly empty.
 *
 * The order matters: unplugging first stops the charger from
 * putting the level straight back up.
 */
export function lowBatteryCommands(level: number): string[][] {
  return [
    ["dumpsys", "battery", "unplug"],
    ["dumpsys", "battery", "set", "level", String(level)],
    ["dumpsys", "battery", "set", "status", "3"],
    ["dumpsys", "battery", "set", "ac", "0"],
    ["dumpsys", "battery", "set", "usb", "0"],
    ["dumpsys", "battery", "set", "wireless", "0"],
  ];
}

/** The command that puts the battery back as it was. */
export function batteryRestoreCommands(): string[][] {
  return [["dumpsys", "battery", "reset"]];
}

/** The power supply files the battery's own numbers live in. */
export const BATTERY_PATHS = {
  cycleCount: "/sys/class/power_supply/battery/cycle_count",
  chargeFull: "/sys/class/power_supply/battery/charge_full",
  chargeFullDesign: "/sys/class/power_supply/battery/charge_full_design",
  chargeLimit: "/sys/class/power_supply/battery/charge_control_end_threshold",
  chargeLimitStart: "/sys/class/power_supply/battery/charge_control_start_threshold",
} as const;

/**
 * The charge limit, as a percentage.
 *
 * The kernel's charge-control module takes the end threshold as a
 * percentage of the full charge, so "70" means "stop at 70%". The
 * file only exists on the phones whose maker shipped the module, so
 * a missing file is an answer in itself: the phone cannot do it.
 */
export function parseChargeLimit(output: string): number | null {
  const match = output.match(/(\d{1,3})/);
  if (!match) return null;
  const value = Number(match[1]);
  return value >= 0 && value <= 100 ? value : null;
}

/** Is this the error a missing file gives? */
export function isMissingFileError(output: string): boolean {
  return /No such file or directory|cannot access|not found/i.test(output);
}

/** Is this the error a permission problem gives? */
export function isPermissionError(output: string): boolean {
  return /Permission denied|Operation not permitted/i.test(output);
}

/** The commands that set and read the charge limit. */
export function chargeLimitCommands(percent: number): string[][] {
  return [
    ["sh", "-c", `echo ${percent} > ${BATTERY_PATHS.chargeLimit}`],
    ["sh", "-c", `cat ${BATTERY_PATHS.chargeLimit}`],
  ];
}

/** The command that reads the cycle count. */
export function cycleCountCommand(): string[] {
  return ["cat", BATTERY_PATHS.cycleCount];
}
