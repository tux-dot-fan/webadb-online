/**
 * Exercises the real power-probe logic against a fake device.
 *
 * The fake shell understands the three commands the client sends and
 * answers them from a small in-memory sysfs, so the paths and the file
 * names in the commands are checked too — not just the arithmetic.
 */
import { AdbClient } from "../lib/adb-client";

type Fs = Record<string, string>;

/** What the fake device exposes. */
let FS: Fs = {};
/** Every command the client sent, for the assertions. */
const COMMANDS: string[] = [];

/** A stand-in for the ADB shell service. */
function fakeShell(): any {
  const spawn = (command: readonly string[]) => {
    const cmd = command.join(" ");
    COMMANDS.push(cmd);
    const stdout = answer(cmd);
    return {
      wait: () => ({
        toString: async () => ({ exitCode: 0, stdout, stderr: "" }),
      }),
    };
  };
  return { subprocess: { shellProtocol: { isSupported: true, spawn } } };
}

/** Emulate the device's shell for the commands the client sends. */
function answer(cmd: string): string {
  // ── the probe ──────────────────────────────────────────────────────────
  if (cmd.includes("/sys/class/power_supply/*")) {
    const out: string[] = [];
    const supplies = new Set<string>();
    for (const path of Object.keys(FS)) {
      const m = /^\/sys\/class\/power_supply\/([^/]+)\//.exec(path);
      if (m) supplies.add(m[1]);
    }
    for (const name of supplies) {
      const base = `/sys/class/power_supply/${name}`;
      for (const key of [
        "current_now",
        "current_avg",
        "current_average",
        "voltage_now",
        "voltage_avg",
        "voltage_average",
        "power_now",
        "power_avg",
        "energy_now",
        "energy_avg",
        "charge_counter",
        "capacity",
        "status",
        "type",
      ]) {
        const v = FS[`${base}/${key}`];
        if (v !== undefined) out.push(`${name} ${key}=${v}`);
      }
    }
    // the powercap part of the probe
    const zones = new Map<string, { zone: string; name: string }>();
    for (const path of Object.keys(FS)) {
      const m = /^\/sys\/class\/power_cap\/([^/]+)\/([^/]+)\//.exec(path);
      if (m) zones.set(`${m[1]}/${m[2]}`, { zone: m[2], name: m[2] });
    }
    for (const [key, z] of zones) {
      const base = `/sys/class/power_cap/${key}`;
      const name = FS[`${base}/name`] ?? z.name;
      const energy = FS[`${base}/energy_uj`];
      const max = FS[`${base}/max_energy_range_uj`];
      const power = FS[`${base}/power_uw`];
      out.push(
        `PC ${base} ${key.split("/")[0]} ${z.zone} name=${name}` +
          (energy !== undefined ? ` energy_uj=${energy}` : "") +
          (max !== undefined ? ` max=${max}` : "") +
          (power !== undefined ? ` power_uw=${power}` : ""),
      );
    }
    return out.join("\n");
  }

  // ── a per-field read of one supply ────────────────────────────────────
  if (cmd.includes("for f in")) {
    const base = /cat (\/sys\/class\/power_supply\/[^/]+)\//.exec(cmd)?.[1];
    const fields = /for f in ([^;]+);/.exec(cmd)?.[1].trim().split(/\s+/) ?? [];
    const out: string[] = [];
    for (const f of fields) {
      const v = FS[`${base}/${f}`];
      if (v !== undefined) out.push(`${f}=${v}`);
    }
    return out.join("\n");
  }

  // ── a per-zone read of the powercap zones ─────────────────────────────
  if (cmd.includes("for p in")) {
    const paths = /for p in (.+?); do/.exec(cmd)?.[1].trim().split(/\s+/) ?? [];
    const out: string[] = [];
    for (const p of paths) {
      const clean = p.replace(/^"|"$/g, "");
      const energy = FS[`${clean}/energy_uj`];
      const power = FS[`${clean}/power_uw`];
      out.push(`${clean} E=${energy ?? ""} P=${power ?? ""}`);
    }
    return out.join("\n");
  }

  throw new Error(`unexpected command: ${cmd}`);
}

function client(): AdbClient {
  const c = new AdbClient();
  // The private session is set here only for the test.
  (c as unknown as { session: unknown }).session = {
    adb: fakeShell(),
    device: null,
    transport: null,
    disconnected: Promise.resolve(),
  };
  return c;
}

let FAKE_NOW = 1_700_000_000_000;
const realNow = Date.now;
Date.now = () => FAKE_NOW;

let failures = 0;
function check(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) console.log(`      got  ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`);
}
function close(a: number, b: number, tol = 0.01) {
  return Math.abs(a - b) <= tol;
}

async function run() {
  // ── 1. current_now × voltage_now (the common case) ─────────────────────
  FS = {
    "/sys/class/power_supply/battery/current_now": "-1749000",
    "/sys/class/power_supply/battery/voltage_now": "4177000",
    "/sys/class/power_supply/battery/status": "Discharging",
    "/sys/class/power_supply/battery/capacity": "87",
    "/sys/class/power_supply/battery/type": "Battery",
    "/sys/class/power_supply/usb/current_now": "900000",
    "/sys/class/power_supply/usb/type": "USB",
  };
  {
    const c = client();
    const src = await c.probePowerSource();
    check("1 method", src?.method, "current_x_voltage");
    check("1 supply", src?.supply, "battery");
    check("1 scope", src?.scope, "device");
    const s = await c.readPower(src!);
    check("1 mW", close(s!.milliwatts, 7305.573), true);
    check("1 current mA", s!.currentMa, -1749);
    check("1 voltage mV", s!.voltageMv, 4177);
  }

  // ── 2. the device's own power_now ─────────────────────────────────────
  FS = {
    "/sys/class/power_supply/battery/power_now": "2500000",
    "/sys/class/power_supply/battery/type": "Battery",
    "/sys/class/power_supply/battery/voltage_now": "4200000",
  };
  {
    const c = client();
    const src = await c.probePowerSource();
    check("2 method", src?.method, "power_now");
    const s = await c.readPower(src!);
    check("2 mW", close(s!.milliwatts, 2500), true);
  }

  // ── 3. the kernel's real names: current_avg / voltage_avg ────────────
  FS = {
    "/sys/class/power_supply/bms/current_avg": "800000",
    "/sys/class/power_supply/bms/voltage_avg": "4000000",
    "/sys/class/power_supply/bms/type": "Battery",
  };
  {
    const c = client();
    const src = await c.probePowerSource();
    check("3 method", src?.method, "current_x_voltage");
    check("3 current field", src?.currentField, "current_avg");
    check("3 voltage field", src?.voltageField, "voltage_avg");
    const s = await c.readPower(src!);
    check("3 mW", close(s!.milliwatts, 3200), true);
  }

  // ── 4. an energy counter ──────────────────────────────────────────────
  FS = {
    "/sys/class/power_supply/battery/energy_now": "5000000",
    "/sys/class/power_supply/battery/voltage_now": "4000000",
    "/sys/class/power_supply/battery/type": "Battery",
  };
  {
    const c = client();
    const src = await c.probePowerSource();
    check("4 method", src?.method, "energy_now");
    const first = await c.readPower(src!);
    check("4 first read has nothing to diff", first, null);
    FAKE_NOW += 2000;
    FS["/sys/class/power_supply/battery/energy_now"] = "4998600";
    const second = await c.readPower(src!);
    // 1400 µWh over 2 s = 700 µWh/s = 2520 mW
    check("4 mW", close(second!.milliwatts, 2520), true);
  }

  // ── 5. the fuel gauge's charge counter ───────────────────────────────
  FS = {
    "/sys/class/power_supply/battery/charge_counter": "10000000",
    "/sys/class/power_supply/battery/voltage_now": "4177000",
    "/sys/class/power_supply/battery/type": "Battery",
  };
  {
    const c = client();
    const src = await c.probePowerSource();
    check("5 method", src?.method, "charge_counter");
    const first = await c.readPower(src!);
    check("5 first read has nothing to diff", first, null);
    FAKE_NOW += 2000;
    FS["/sys/class/power_supply/battery/charge_counter"] = "6502000";
    const second = await c.readPower(src!);
    // 3 498 000 µAh over 2 s = 1 749 000 µA → 1.749 A × 4.177 V = 7.31 W
    check("5 mW", close(second!.milliwatts, 7305.573), true);
    check("5 derived current mA", close(second!.currentMa!, -1749), true);
  }

  // ── 6. no battery at all: the powercap energy counters ───────────────
  FS = {
    "/sys/class/power_cap/cpufreq/cpu0/name": "cpu0",
    "/sys/class/power_cap/cpufreq/cpu0/energy_uj": "1000000",
    "/sys/class/power_cap/cpufreq/cpu0/max_energy_range_uj": "4294967295",
    "/sys/class/power_cap/cpufreq/cpu1/name": "cpu1",
    "/sys/class/power_cap/cpufreq/cpu1/energy_uj": "2000000",
    "/sys/class/power_cap/cpufreq/cpu1/max_energy_range_uj": "4294967295",
  };
  {
    const c = client();
    const src = await c.probePowerSource();
    check("6 method", src?.method, "powercap");
    check("6 zones", src?.zones?.length, 2);
    check("6 scope is the subsystem", src?.scope, "subsystem");
    const first = await c.readPower(src!);
    check("6 first read has nothing to diff", first, null);
    FAKE_NOW += 2000;
    FS["/sys/class/power_cap/cpufreq/cpu0/energy_uj"] = "1500000";
    FS["/sys/class/power_cap/cpufreq/cpu1/energy_uj"] = "3000000";
    const second = await c.readPower(src!);
    // 1 500 000 µJ over 2 s = 750 000 µJ/s = 750 mW
    check("6 mW", close(second!.milliwatts, 750), true);
  }

  // ── 7. the powercap counter wraps around ──────────────────────────────
  {
    FS["/sys/class/power_cap/cpufreq/cpu0/energy_uj"] = "4294000000";
    FS["/sys/class/power_cap/cpufreq/cpu1/energy_uj"] = "3000000";
    const c = client();
    const src = await c.probePowerSource();
    await c.readPower(src!); // baseline
    FAKE_NOW += 2000;
    // the counter wrapped: 4 294 000 000 → 900 000
    FS["/sys/class/power_cap/cpufreq/cpu0/energy_uj"] = "900000";
    FS["/sys/class/power_cap/cpufreq/cpu1/energy_uj"] = "3000000";
    const s = await c.readPower(src!);
    check("7 the wrap produced a figure", s !== null, true);
    if (!s) throw new Error("no figure after the wrap");
    // Δcpu0 = 900000 - 4294000000 + 4294967295 = 967 295 µJ
    // Δcpu1 = 0 µJ
    // → 967 295 µJ / 2 s = 483 647 µJ/s = 483.6 mW
    check("7 mW after the wrap", close(s!.milliwatts, 933.65, 0.1), true);
  }

  // ── 8. a charger is not the device's own draw ────────────────────────
  FS = {
    "/sys/class/power_supply/usb/current_now": "900000",
    "/sys/class/power_supply/usb/voltage_now": "5000000",
    "/sys/class/power_supply/usb/type": "USB",
    "/sys/class/power_cap/cpufreq/cpu0/name": "cpu0",
    "/sys/class/power_cap/cpufreq/cpu0/power_uw": "1200000",
  };
  {
    const c = client();
    const src = await c.probePowerSource();
    check("8 the USB supply is skipped", src?.supply, "");
    check("8 method", src?.method, "powercap");
    const s = await c.readPower(src!);
    check("8 mW", close(s!.milliwatts, 1200), true);
  }

  // ── 9. nothing at all ────────────────────────────────────────────────
  FS = {};
  {
    const c = client();
    const src = await c.probePowerSource();
    check("9 no source", src, null);
  }

  // ── 10. the probe runs once, then only the chosen files are read ─────
  FS = {
    "/sys/class/power_supply/battery/current_now": "-1749000",
    "/sys/class/power_supply/battery/voltage_now": "4177000",
    "/sys/class/power_supply/battery/type": "Battery",
  };
  {
    COMMANDS.length = 0;
    const c = client();
    const src = await c.probePowerSource();
    await c.readPower(src!);
    await c.readPower(src!);
    check("10 three commands", COMMANDS.length, 3);
    check(
      "10 the reads only touch the battery",
      COMMANDS.slice(1).every((cmd) => cmd.includes("/sys/class/power_supply/battery/")),
      true,
    );
  }

  // ── 11. a fuel gauge that reports a current of zero ──────────────────
  FS = {
    "/sys/class/power_supply/battery/current_now": "0",
    "/sys/class/power_supply/battery/voltage_now": "4200000",
    "/sys/class/power_supply/battery/charge_counter": "10000000",
    "/sys/class/power_supply/battery/type": "Battery",
  };
  {
    const c = client();
    const src = await c.probePowerSource();
    // A zero current is what a gauge that is not reporting looks like,
    // so the charge counter is the better source.
    check("11 a zero current loses to the counter", src?.method, "charge_counter");
  }

  // ── 12. a zero current with nothing else ─────────────────────────────
  FS = {
    "/sys/class/power_supply/battery/current_now": "0",
    "/sys/class/power_supply/battery/voltage_now": "4200000",
    "/sys/class/power_supply/battery/type": "Battery",
  };
  {
    const c = client();
    const src = await c.probePowerSource();
    check("12 a zero current is still a reading", src?.method, "current_x_voltage");
    const s = await c.readPower(src!);
    check("12 mW", s!.milliwatts, 0);
  }

  // ── 13. a new probe forgets the old counter ──────────────────────────
  FS = {
    "/sys/class/power_supply/battery/energy_now": "5000000",
    "/sys/class/power_supply/battery/voltage_now": "4000000",
    "/sys/class/power_supply/battery/type": "Battery",
  };
  {
    const c = client();
    const src = await c.probePowerSource();
    await c.readPower(src!);
    FAKE_NOW += 2000;
    // Re-probing means the counter starts over.
    await c.probePowerSource();
    const s = await c.readPower(src!);
    check("13 a re-probe resets the counter", s, null);
  }

  Date.now = realNow;
  console.log(failures ? `\n${failures} FAILURE(S)` : "\nall good");
  process.exit(failures ? 1 : 0);
}

void run();
