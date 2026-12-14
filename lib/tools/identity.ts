/**
 * The identity editor: changing what the phone says it is.
 *
 * What can be changed, and how
 * ----------------------------
 * The values fall into three groups, and the difference matters because
 * they need different privileges and take effect at different times:
 *
 *   1. **Settings values** — the Android ID and the Bluetooth name live
 *      in the settings database. The shell user holds
 *      `WRITE_SECURE_SETTINGS`, so `settings put` writes them without
 *      root. They are picked up by most apps immediately; a few cache
 *      them until the next boot.
 *
 *   2. **Runtime properties** — the carrier name is a `gsm.*` property.
 *      `setprop` writes it, but SELinux may refuse, and the telephony
 *      stack may overwrite it when the SIM re-registers.
 *
 *   3. **Boot properties** — `ro.product.*` and `ro.serialno` are
 *      `ro.` properties: the property service loads them once at boot
 *      and then they are read-only. Changing them means changing the
 *      file they came from (`build.prop`) and rebooting, or using
 *      `resetprop` (Magisk) to override them in memory.
 *
 * The tool picks the best available route and says which one it used.
 * It never pretends a change took effect: every write is verified by
 * reading the value back.
 *
 * Backups
 * -------
 * Nothing is written before the current values and the `build.prop`
 * files have been copied to `/data/local/tmp/webadb/`, which the shell
 * user can write to. A backup is made **every time** the user applies
 * changes, so the file that matches the current state is always the
 * one on disk.
 */

/** How a value is stored and therefore how it has to be changed. */
export type IdentityFieldKind =
  /** A `ro.` property: needs build.prop or resetprop, needs a reboot. */
  | "boot-prop"
  /** A value in the secure settings database. */
  | "secure-setting"
  /** A value in the global settings database. */
  | "global-setting"
  /** A `gsm.*` property, rewritten by the telephony stack. */
  | "runtime-prop";

export interface IdentityField {
  /** The stable id used in the form and in the backup file. */
  id: string;
  /** The system property, when the value lives in one. */
  prop?: string;
  /** The settings namespace, for the settings-backed fields. */
  namespace?: "secure" | "global";
  /** The settings key, for the settings-backed fields. */
  key?: string;
  /** How the value is stored. */
  kind: IdentityFieldKind;
  /**
   * Whether the field needs a root shell.
   *
   * The settings-backed fields do not; the property-backed ones do,
   * because `ro.` properties are read-only after boot.
   */
  needsRoot: boolean;
  /** A short hint about what happens when this field is changed. */
  note?: string;
}

/**
 * The fields this editor offers.
 *
 * `ro.product.device` is the codename ("raven"), `ro.product.model` is
 * the name on the box ("Pixel 6 Pro"). Both are often called "the
 * model" by people, which is why they are separate fields here.
 */
export const IDENTITY_FIELDS: IdentityField[] = [
  {
    id: "device",
    prop: "ro.product.device",
    kind: "boot-prop",
    needsRoot: true,
    note: "The codename, e.g. raven. Some apps match on it.",
  },
  {
    id: "brand",
    prop: "ro.product.brand",
    kind: "boot-prop",
    needsRoot: true,
  },
  {
    id: "manufacturer",
    prop: "ro.product.manufacturer",
    kind: "boot-prop",
    needsRoot: true,
  },
  {
    id: "model",
    prop: "ro.product.model",
    kind: "boot-prop",
    needsRoot: true,
    note: "The name on the box. Also the fallback Bluetooth name.",
  },
  {
    id: "androidId",
    namespace: "secure",
    key: "android_id",
    kind: "secure-setting",
    needsRoot: false,
    note: "Unique per app and user. Apps usually read it after a reboot.",
  },
  {
    id: "serial",
    prop: "ro.serialno",
    kind: "boot-prop",
    needsRoot: true,
  },
  {
    id: "bluetoothName",
    namespace: "global",
    key: "bluetooth_name",
    kind: "global-setting",
    needsRoot: false,
  },
  {
    id: "operator",
    prop: "gsm.operator.alpha",
    kind: "runtime-prop",
    needsRoot: false,
    note: "The telephony stack may overwrite it when the SIM re-registers.",
  },
];

/** The field with this id. */
export function fieldById(id: string): IdentityField | undefined {
  return IDENTITY_FIELDS.find((f) => f.id === id);
}

/** The current value of every field, keyed by field id. */
export type IdentityValues = Record<string, string>;

/**
 * The `build.prop` files a modern Android phone may carry.
 *
 * Since Android 10 the properties are split across partitions, and
 * the same key can live in more than one of them. The list is in the
 * order the tool should look: the first file that holds the key is
 * the one that gets edited.
 */
export const BUILD_PROP_PATHS = [
  "/system/build.prop",
  "/system/product/build.prop",
  "/system/product/etc/build.prop",
  "/system/vendor/build.prop",
  "/system/odm/etc/build.prop",
  "/system_ext/etc/build.prop",
];

/** Where the backups are written. The shell user owns this directory. */
export const BACKUP_DIR = "/data/local/tmp/webadb";

/**
 * Read one value out of a `getprop` or `settings get` answer.
 *
 * `getprop` prints an empty line for a property that is not set, and
 * `settings get` prints `null`. Both mean "this phone has no value
 * here", which is worth showing rather than hiding.
 */
export function parseSettingValue(stdout: string): string {
  const value = stdout.trim();
  if (value === "" || value === "null" || value === "undefined") return "";
  return value;
}

/**
 * Replace one property in a `build.prop` file.
 *
 * The file is a list of `key=value` lines. A property that is already
 * there is replaced in place; one that is missing is appended, because
 * a property the file does not mention still works when it is added.
 *
 * The lines that are comments and the blank lines are left alone, and
 * the file keeps its line endings — `build.prop` is parsed by init,
 * and a mangled file means a phone that boots to a blank screen.
 */
export function patchBuildProp(
  content: string,
  key: string,
  value: string,
): string {
  const lines = content.split("\n");
  const pattern = new RegExp(`^(\\s*${escapeRegExp(key)}\\s*=)`);
  let found = false;

  const patched = lines.map((line) => {
    if (found) return line;
    if (!pattern.test(line)) return line;
    found = true;
    // Keep the original spacing around the `=`.
    const separator = line.match(/^(\s*[^=]*?)(\s*=\s*)/);
    const left = separator ? separator[1] : `${key}`;
    const gap = separator ? separator[2] : "=";
    return `${left}${gap}${value}`;
  });

  if (found) return patched.join("\n");

  // Not present: append it. A file that ends with a newline keeps
  // one; a file that does not gets one first.
  const out = patched.join("\n");
  const tail = out.endsWith("\n") ? out : `${out}\n`;
  return `${tail}${key}=${value}\n`;
}

/** Which of the given files holds this property. */
export function findPropFile(
  files: { path: string; content: string }[],
  key: string,
): { path: string; content: string } | null {
  const pattern = new RegExp(`^\\s*${escapeRegExp(key)}\\s*=`, "m");
  for (const file of files) {
    if (pattern.test(file.content)) return file;
  }
  return null;
}

/** Escape a string for use inside a regular expression. */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The backup file: the values as they were before the change.
 *
 * It is written to the device *and* offered to the user as a
 * download, because the device copy is the one that matters if the
 * tool is not the thing that broke something.
 */
export interface IdentityBackup {
  /** The format marker, so a foreign file is not mistaken for ours. */
  format: "webadb-identity-backup";
  /** When the backup was taken, Unix milliseconds. */
  takenAt: number;
  /** The values before the change. */
  values: IdentityValues;
  /** The `build.prop` files as they were, with the path they came from. */
  buildProps: { path: string; content: string }[];
}

/** Build the backup document. */
export function makeBackup(
  values: IdentityValues,
  buildProps: { path: string; content: string }[],
  takenAt: number,
): IdentityBackup {
  return {
    format: "webadb-identity-backup",
    takenAt,
    values,
    buildProps,
  };
}

/** Serialise a backup for the device and for download. */
export function serialiseBackup(backup: IdentityBackup): string {
  return `${JSON.stringify(backup, null, 2)}\n`;
}

/**
 * Read a backup file back.
 *
 * Returns null for anything that is not one of our backups, so the UI
 * can say "that is not a backup from this tool" instead of restoring
 * rubbish.
 */
export function parseBackup(text: string): IdentityBackup | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const obj = data as Record<string, unknown>;
  if (obj.format !== "webadb-identity-backup") return null;
  if (typeof obj.values !== "object" || obj.values === null) return null;
  const values: IdentityValues = {};
  for (const [key, value] of Object.entries(obj.values as Record<string, unknown>)) {
    if (typeof value === "string") values[key] = value;
  }
  const buildProps: { path: string; content: string }[] = [];
  if (Array.isArray(obj.buildProps)) {
    for (const entry of obj.buildProps) {
      if (
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as { path?: unknown }).path === "string" &&
        typeof (entry as { content?: unknown }).content === "string"
      ) {
        buildProps.push({
          path: (entry as { path: string }).path,
          content: (entry as { content: string }).content,
        });
      }
    }
  }
  return {
    format: "webadb-identity-backup",
    takenAt: typeof obj.takenAt === "number" ? obj.takenAt : 0,
    values,
    buildProps,
  };
}

/** The file name for a backup taken at this moment. */
export function backupFileName(takenAt: number): string {
  const stamp = new Date(takenAt)
    .toISOString()
    .replace(/[:.]/g, "-")
    .replace("T", "_")
    .slice(0, 19);
  return `${BACKUP_DIR}/identity-backup-${stamp}.json`;
}

/**
 * The result of applying one field.
 *
 * The tool reports what actually happened rather than what it hoped
 * would happen: a write that the phone refused is a failure, not a
 * quiet success.
 */
export interface FieldResult {
  id: string;
  status: "ok" | "failed" | "skipped";
  /** The value that was read back after the write, when there was one. */
  after?: string;
  /** The device's own explanation, when there was one. */
  message?: string;
}

/** The outcome of the whole apply run. */
export interface ApplyOutcome {
  results: FieldResult[];
  /** Where the backup was written on the device. */
  backupPath?: string;
  /** True when a reboot is needed for the changes to take effect. */
  rebootNeeded: boolean;
}
