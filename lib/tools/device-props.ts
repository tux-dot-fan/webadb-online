/**
 * The device property lab: everything `getprop` knows about the phone.
 *
 * Android's property service is a flat key/value store that init
 * fills at boot. Some keys are ordinary, some are marked `persist.`
 * (they survive a reboot by being written to a file), and some are
 * marked `ro.` (the property service loads them once and then refuses
 * to change them).
 *
 * The distinction matters for an editor:
 *
 *   - `ro.` keys cannot be set with `setprop` at all. The command fails
 *     with "failed to set property ... Read-only property". The editor
 *     says so instead of showing a button that will fail.
 *   - `persist.` keys are written to `/data/property/persistent_properties`
 *     by the property service, so they survive a reboot — but only if
 *     the property is allowed to be persistent in the first place.
 *   - Everything else lives in memory and is gone after a reboot.
 *
 * `getprop` prints one line per property, in the form
 * `[ro.product.model]: [Pixel 6 Pro]`. The brackets are part of the
 * format, and a value that itself contains brackets is still one line:
 * the format is "first bracket, then last bracket".
 */

export interface DeviceProperty {
  key: string;
  value: string;
}

/**
 * Parse the output of `getprop` into a list of properties.
 *
 * `getprop` with no argument prints every property; `getprop <key>`
 * prints just that one, in the same format.
 */
export function parseGetprop(output: string): DeviceProperty[] {
  const properties: DeviceProperty[] = [];
  for (const line of output.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (!trimmed.startsWith("[")) continue;
    // The key ends at the first "]:" and the value is whatever is
    // between the last "[" and the last "]".
    const keyEnd = trimmed.indexOf("]:");
    if (keyEnd < 0) continue;
    const key = trimmed.slice(1, keyEnd).trim();
    const rest = trimmed.slice(keyEnd + 2).trim();
    const value = rest.startsWith("[") && rest.endsWith("]")
      ? rest.slice(1, -1)
      : rest;
    if (!key) continue;
    properties.push({ key, value });
  }
  return properties;
}

/**
 * Parse the output of `getprop <key>`.
 *
 * `getprop` prints nothing at all for a property that is not set, and
 * `[key]: [value]` for one that is.
 */
export function parseGetpropValue(output: string): string {
  const properties = parseGetprop(output);
  if (properties.length > 0) return properties[0].value;
  return "";
}

/**
 * Is this property written to disk when it is set?
 *
 * The `persist.` prefix is what the property service uses to decide
 * that a property should survive a reboot. It is the only marker
 * there is: the property service does not expose the decision.
 */
export function isPersistentKey(key: string): boolean {
  return key.startsWith("persist.");
}

/**
 * Is this property read-only after boot?
 *
 * `ro.` properties are loaded once, at boot, and the property service
 * then refuses to change them. `setprop` on one fails.
 */
export function isReadOnlyKey(key: string): boolean {
  return key.startsWith("ro.");
}

/**
 * How a property behaves when it is set. Used to tell the user what
 * to expect before they try.
 */
export type PropertyKind = "read-only" | "persistent" | "volatile";

/** What kind of property this key is. */
export function propertyKind(key: string): PropertyKind {
  if (isReadOnlyKey(key)) return "read-only";
  if (isPersistentKey(key)) return "persistent";
  return "volatile";
}

/**
 * Filter properties by a search string.
 *
 * The search covers both the key and the value, because "which
 * property holds my IMEI" is a question about values, and "which
 * properties mention bluetooth" is a question about keys. The search
 * is case-insensitive and matches anywhere in the string.
 */
export function searchProperties(
  properties: DeviceProperty[],
  query: string,
): DeviceProperty[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return properties;
  return properties.filter(
    (p) =>
      p.key.toLowerCase().includes(needle) ||
      p.value.toLowerCase().includes(needle),
  );
}

/**
 * The SELinux mode of the phone.
 *
 * `getenforce` prints one word. On a phone where SELinux is off
 * entirely it prints "Disabled"; on a phone where the command does not
 * exist it prints nothing.
 */
export type SelinuxMode = "Enforcing" | "Permissive" | "Disabled" | "Unknown";

/**
 * Parse `getenforce`.
 *
 * The output is "Enforcing", "Permissive" or "Disabled", depending on
 * the phone. Anything else — including no output at all, which is what
 * a phone without `getenforce` gives — is "Unknown", because claiming
 * a mode the phone did not report would be a lie.
 */
export function parseSelinuxMode(output: string): SelinuxMode {
  const value = output.trim();
  if (/^Enforcing$/i.test(value)) return "Enforcing";
  if (/^Permissive$/i.test(value)) return "Permissive";
  if (/^Disabled$/i.test(value)) return "Disabled";
  return "Unknown";
}

/**
 * The mode `setenforce` would set.
 *
 * `setenforce 0` is permissive, `setenforce 1` is enforcing. There is
 * no `setenforce 2` — "Disabled" needs a permissive phone to be
 * rebooted into a disabled one, which is a different operation and
 * the tool does not offer it.
 */
export function selinuxModeArg(mode: SelinuxMode): 0 | 1 | null {
  if (mode === "Permissive") return 0;
  if (mode === "Enforcing") return 1;
  return null;
}

/**
 * The result of a property write.
 *
 * The tool never reports a change it did not read back.
 */
export interface PropertyWriteResult {
  key: string;
  status: "ok" | "failed" | "rejected";
  /** The value that was read back after the write. */
  after?: string;
  /** The device's own explanation. */
  message?: string;
}

/**
 * Check a write against what the phone reports afterwards.
 *
 * The value is compared as a string, but the phone may normalise it:
 * `setprop` on a boolean property stores "1" where "true" was typed.
 * A value that differs only by that normalisation counts as set.
 */
export function checkPropertyWrite(
  key: string,
  wanted: string,
  after: string,
): PropertyWriteResult {
  if (after === wanted) return { key, status: "ok", after };
  const normalise = (v: string) => {
    const lower = v.trim().toLowerCase();
    if (lower === "true") return "1";
    if (lower === "false") return "0";
    if (lower === "yes") return "1";
    if (lower === "no") return "0";
    return v.trim();
  };
  if (normalise(after) === normalise(wanted)) {
    return { key, status: "ok", after };
  }
  return {
    key,
    status: "failed",
    after,
    message: `the phone reports "${after}"`,
  };
}

/**
 * The file that holds the properties that survive a reboot.
 *
 * Reading it needs root, and it is the only way to tell whether a
 * `persist.` property really was written to disk — the property
 * service says it persisted, but the file is the truth.
 */
export const PERSISTENT_PROPERTIES_PATH =
  "/data/property/persistent_properties";

/** The properties in the persistent file, parsed the same way. */
export function parsePersistentProperties(
  content: string,
): DeviceProperty[] {
  const properties: DeviceProperty[] = [];
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    // The format is `persist.<key>=<value>`.
    const equals = trimmed.indexOf("=");
    if (equals < 0) continue;
    const key = trimmed.slice(0, equals).trim();
    const value = trimmed.slice(equals + 1).trim();
    if (!key) continue;
    properties.push({ key, value });
  }
  return properties;
}
