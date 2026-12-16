/**
 * The sensor simulator: the phone's sensors, and a fake position.
 *
 * Two very different things live in this module, and the difference
 * matters more than anything else on the page.
 *
 * **What the shell can do.**
 *
 * - Read the sensor inventory: `dumpsys sensorservice` lists every
 *   sensor, its vendor, its range, its resolution and its power cost,
 *   plus the operation mode the service is in.
 * - Drive a mock GPS provider. Android 12 (API 31) added
 *   `cmd location providers`, and the shell can add a test provider,
 *   enable it and move it. That is a complete mock location.
 * - Switch the sensor service into DATA_INJECTION mode, which makes
 *   the HAL ignore the physical sensors and take the values from a
 *   test app instead.
 *
 * **What the shell cannot do.**
 *
 * - Inject accelerometer or gyroscope *values*. The injection API is
 *   `SensorManager.injectSensorData()`, and only an on-device app can
 *   call it. There is no shell command for it. The browser cannot call
 *   it either. So the mode can be switched, but the values have to
 *   come from an app.
 * - Shake the phone. Same reason.
 *
 * The emulator's console (`adb emu sensor set acceleration …`) does all
 * of this, but it is only reachable over the emulator's console port,
 * and webadb talks to a phone over USB.
 */

/** One sensor, as the service reports it. */
export interface SensorInfo {
  /** The service's handle, e.g. "0x00000001". */
  handle: string;
  /** The sensor's name, e.g. "Accelerometer". */
  name: string;
  /** The vendor string, e.g. "AOSP". */
  vendor: string;
  /** The version string. */
  version: string;
  /** The sensor type number. */
  type: string;
  /** The maximum sampling rate, e.g. "400.00Hz". */
  maxRate: string;
  /** The minimum delay between samples, e.g. "min delay 2000us". */
  minDelay: string;
  /** The number of axes, e.g. "3-axis". */
  axes: string;
  /** The maximum range, e.g. "19.62 m/s^2". */
  maxRange: string;
  /** The resolution, e.g. "0.0098 (resolution)". */
  resolution: string;
  /** The power cost, e.g. "0.0976 (power)". */
  power: string;
}

/**
 * The operation mode of the sensor service.
 *
 * NORMAL is the everyday one. DATA_INJECTION means the HAL is taking
 * its values from a test app. RESTRICTED means only allow-listed
 * packages may use the sensors (that is the CTS mode).
 */
export type SensorMode =
  | "NORMAL"
  | "DATA_INJECTION"
  | "RESTRICTED"
  | "REPLAY_DATA_INJECTION"
  | "HAL_BYPASS_REPLAY_DATA_INJECTION";

/**
 * Parse the sensor list out of `dumpsys sensorservice`.
 *
 * The service prints one line per sensor:
 *
 *     0x00000001) Accelerometer | AOSP | 1.0 | 3 | 400.00Hz | min delay 2000us | 3-axis | 19.62 m/s^2 | 0.0098 (resolution) | 0.0976 (power)
 *
 * The parts are separated by pipes, and a build that does not report
 * the power cost simply has one field less, so the parser works from
 * the parts it is given rather than from a fixed count.
 */
export function parseSensorList(output: string): SensorInfo[] {
  const sensors: SensorInfo[] = [];
  for (const line of output.split("\n")) {
    const trimmed = line.trim();
    if (!/^0x[0-9a-fA-F]+\)/.test(trimmed)) continue;
    const parts = trimmed.split("|").map((part) => part.trim());
    if (parts.length < 4) continue;
    const head = parts[0];
    const handle = head.slice(0, head.indexOf(")")).trim();
    const name = head.slice(head.indexOf(")") + 1).trim();
    if (!handle || !name) continue;
    sensors.push({
      handle,
      name,
      vendor: parts[1] ?? "",
      version: parts[2] ?? "",
      type: parts[3] ?? "",
      maxRate: parts[4] ?? "",
      minDelay: parts[5] ?? "",
      axes: parts[6] ?? "",
      maxRange: parts[7] ?? "",
      resolution: parts[8] ?? "",
      power: parts[9] ?? "",
    });
  }
  return sensors;
}

/**
 * The operation mode the service is in.
 *
 * The service prints "Current operation mode: NORMAL". A build that
 * does not say so is in NORMAL mode — that is the default and the
 * mode the service starts in.
 */
export function parseSensorMode(output: string): SensorMode {
  const match = output.match(/Current operation mode:\s*([A-Z_]+)/);
  const mode = match?.[1];
  if (
    mode === "NORMAL" ||
    mode === "DATA_INJECTION" ||
    mode === "RESTRICTED" ||
    mode === "REPLAY_DATA_INJECTION" ||
    mode === "HAL_BYPASS_REPLAY_DATA_INJECTION"
  ) {
    return mode;
  }
  return "NORMAL";
}

/** The standard provider names the platform knows. */
export const LOCATION_PROVIDERS = ["gps", "fused", "network", "passive"] as const;

/** One point of a route. */
export interface RoutePoint {
  latitude: number;
  longitude: number;
  accuracy: number;
}

/**
 * The `--location` argument.
 *
 * The latitude comes FIRST, which is the opposite of the `geo fix`
 * command and catches people out. The longitude is negative in the
 * western hemisphere and must keep its sign.
 */
export function formatLocationArgument(point: RoutePoint): string {
  return `${point.latitude},${point.longitude}`;
}

/**
 * The commands that make the fake position appear.
 *
 * The order matters. `add-test-provider` fails with a SecurityException
 * until the app op is granted, so the app op goes first.
 */
export function mockLocationCommands(
  provider: string,
  point: RoutePoint,
): string[][] {
  return [
    ["appops", "set", "com.android.shell", "android:mock_location", "allow"],
    ["cmd", "location", "providers", "add-test-provider", provider],
    ["cmd", "location", "providers", "set-test-provider-enabled", provider, "true"],
    [
      "cmd",
      "location",
      "providers",
      "set-test-provider-location",
      provider,
      "--location",
      formatLocationArgument(point),
      "--accuracy",
      String(point.accuracy),
    ],
  ];
}

/** The commands that take the fake position away again. */
export function mockLocationCleanupCommands(provider: string): string[][] {
  return [
    [
      "cmd",
      "location",
      "providers",
      "set-test-provider-enabled",
      provider,
      "false",
    ],
    ["cmd", "location", "providers", "remove-test-provider", provider],
    ["appops", "set", "com.android.shell", "android:mock_location", "deny"],
  ];
}

/**
 * The uid the error names, if the error is the app-op one.
 *
 * `add-test-provider` refuses with:
 *
 *     java.lang.SecurityException: android from 10123 not allowed to perform MOCK_LOCATION
 *
 * The uid in that message is the one the app op has to be granted for.
 * Older Android versions want the uid rather than the package name.
 */
export function parseMockLocationUid(output: string): number | null {
  const match = output.match(/from\s+(\d+)\s+not allowed to perform MOCK_LOCATION/);
  if (!match) return null;
  const uid = Number(match[1]);
  return Number.isFinite(uid) ? uid : null;
}

/** Does this error mean the device has no `cmd location providers`? */
export function isMissingProvidersCommand(output: string): boolean {
  return /Unknown command: providers|not found|no such command/i.test(output);
}

/**
 * The last position the service knows about.
 *
 * `dumpsys location` prints a line like:
 *
 *     last location=Location[0,0 0,0 accuracy 0.0 ...]
 *
 * which is what the tool reads back to show where the fake provider
 * actually put the phone.
 */
export function parseLastLocation(output: string): {
  latitude: number;
  longitude: number;
} | null {
  const match = output.match(
    /last location=Location\[\s*([-\d.]+)\s*,\s*([-\d.]+)/,
  );
  if (!match) return null;
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { latitude, longitude };
}

/**
 * The commands that switch the sensor service into data-injection mode
 * and back out of it.
 *
 * `data_injection <package>` names the package that is allowed to
 * inject; the values still come from that app.
 */
export function dataInjectionCommands(pkg: string): string[][] {
  return [
    ["dumpsys", "sensorservice", "data_injection", pkg],
    ["dumpsys", "sensorservice", "enable"],
  ];
}

/** Is this a valid latitude? */
export function isValidLatitude(value: number): boolean {
  return Number.isFinite(value) && value >= -90 && value <= 90;
}

/** Is this a valid longitude? */
export function isValidLongitude(value: number): boolean {
  return Number.isFinite(value) && value >= -180 && value <= 180;
}

/** The point of a route, wrapped around. */
export function routePointAt(points: RoutePoint[], index: number): RoutePoint | null {
  if (points.length === 0) return null;
  return points[((index % points.length) + points.length) % points.length];
}
