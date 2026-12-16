/**
 * The database viewer: an app's private data, read from the phone.
 *
 * An Android app's private data lives in `/data/data/<pkg>/`, and the
 * shell user (uid 2000) cannot read it. There are exactly two ways in,
 * and the tool has to know which one applies before it offers anything:
 *
 *   - **root.** The session is root, so the directory is readable and
 *     writable directly.
 *   - **run-as.** `run-as <pkg>` executes a command as the app's own
 *     uid. That works for an app whose manifest sets
 *     `android:debuggable="true"` — a debug build, or an app that ships
 *     one. No root needed.
 *   - **neither.** The app's data is unreachable. That is Android's
 *     sandbox, and no browser can talk its way past it.
 *
 * The run-as path has a consequence that shapes the whole module: the
 * sync service (ADB's own file transfer) runs as the shell user and
 * cannot be told to run as the app. So under run-as the bytes have to
 * travel as **text**: `cat <file> | base64` on the device, decoded in
 * the browser. The same trick writes a file back, because a shell
 * command cannot be fed stdin.
 */

/** How the tool can reach an app's private data. */
export type AccessMode = "root" | "run-as" | "none";

/**
 * Which access an app gets.
 *
 * Root wins: with root there is no reason to use run-as, and run-as
 * needs the package to be debuggable.
 */
export function accessMode(isRoot: boolean, debuggable: boolean): AccessMode {
  if (isRoot) return "root";
  if (debuggable) return "run-as";
  return "none";
}

/**
 * Does this package have `android:debuggable="true"`?
 *
 * `dumpsys package <pkg>` prints the flags of every package it knows:
 *
 *     Package [com.example.foo] (a1b2c3):
 *       userId=10123
 *       pkgFlags=[ DEBUGGABLE HAS_CODE ALLOW_CLEAR_USER_DATA ]
 *
 * The `DEBUGGABLE` word in the flags list is the signal. A package that
 * is not debuggable has no `run-as` path, and the tool has to say so
 * rather than offering a button that fails.
 */
export function isDebuggablePackage(dumpsysPackage: string): boolean {
  // Only the flags line counts: a package named "com.example.debuggable"
  // would otherwise trip a naive substring search.
  const flagsLine = dumpsysPackage
    .split("\n")
    .find((line) => line.includes("pkgFlags=") || line.includes("flags=["));
  if (!flagsLine) return false;
  return /\bDEBUGGABLE\b/.test(flagsLine);
}

/**
 * Decode the base64 the device sent.
 *
 * `base64` on the phone produces the standard alphabet with no line
 * breaks when the input is short enough; the padding is `=` and the
 * line breaks are simply skipped, because toybox wraps at 76 columns
 * on some builds.
 */
export function decodeBase64(text: string): Uint8Array {
  const clean = text.replace(/[^A-Za-z0-9+/=]/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Encode bytes the way the phone's `base64` expects to read them. */
export function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** The value types a SharedPreferences file can hold. */
export type PrefType = "string" | "int" | "long" | "float" | "boolean" | "set";

/** One entry of a SharedPreferences file. */
export interface PrefValue {
  key: string;
  type: PrefType;
  /** The value as text. A set is the newline-joined members. */
  value: string;
}

/**
 * Parse a SharedPreferences XML file.
 *
 * The file is machine-written and has a fixed shape:
 *
 *     <map>
 *         <string name="key">value</string>
 *         <boolean name="flag" value="true" />
 *         <int name="count" value="42" />
 *         <long name="id" value="9000000000" />
 *         <float name="ratio" value="0.5" />
 *         <set name="tags">
 *             <string>one</string>
 *             <string>two</string>
 *         </set>
 *     </map>
 *
 * The type is in the element name, so a value edited in the browser has
 * to keep it — an int written as a string is read back by the app as
 * the wrong type, and the app then behaves as if the setting were
 * missing.
 */
export function parseSharedPrefs(xml: string): PrefValue[] {
  const entries: PrefValue[] = [];
  // The set elements hold their members, so they are parsed separately
  // and merged back afterwards.
  const sets = new Map<string, string[]>();
  const setRe = /<set\s+name="([^"]*)"\s*>([\s\S]*?)<\/set>/g;
  for (const match of xml.matchAll(setRe)) {
    const members = [...match[2].matchAll(/<string>([\s\S]*?)<\/string>/g)].map(
      (m) => unescapeXml(m[1]),
    );
    sets.set(match[1], members);
  }

  const entryRe =
    /<(string|boolean|int|long|float)\s+name="([^"]*)"\s*(?:value="([^"]*)"\s*)?(?:\/>|>([\s\S]*?)<\/\1>)/g;
  for (const match of xml.matchAll(entryRe)) {
    const [, type, key, value, body] = match;
    if (type === "string") {
      entries.push({ key, type: "string", value: unescapeXml(body ?? "") });
    } else {
      entries.push({
        key,
        type: type as PrefType,
        value: value ?? "",
      });
    }
  }

  for (const [key, members] of sets) {
    entries.push({ key, type: "set", value: members.join("\n") });
  }

  // The file's own order is the app's order; keep it.
  entries.sort((a, b) => a.key.localeCompare(b.key));
  return entries;
}

/**
 * Write a SharedPreferences file back.
 *
 * The XML declaration and the four-space indentation are what the
 * platform writes, and matching it keeps the file readable next to the
 * others. The values are escaped, because a preference can hold
 * anything a user typed.
 */
export function serialiseSharedPrefs(entries: PrefValue[]): string {
  const lines: string[] = [
    "<?xml version='1.0' encoding='utf-8' standalone='yes' ?>",
    "<map>",
  ];
  for (const entry of entries) {
    if (entry.type === "set") {
      lines.push(`    <set name="${escapeXml(entry.key)}">`);
      for (const member of entry.value.split("\n")) {
        if (member) lines.push(`        <string>${escapeXml(member)}</string>`);
      }
      lines.push("    </set>");
    } else if (entry.type === "string") {
      lines.push(
        `    <string name="${escapeXml(entry.key)}">${escapeXml(entry.value)}</string>`,
      );
    } else {
      lines.push(
        `    <${entry.type} name="${escapeXml(entry.key)}" value="${escapeXml(entry.value)}" />`,
      );
    }
  }
  lines.push("</map>");
  return lines.join("\n") + "\n";
}

/** The five kinds of file in an app's data directory. */
export type DataFileKind = "database" | "prefs" | "webview" | "other";

/**
 * Which kind of file is this?
 *
 * The name alone is enough for the three directories the platform
 * defines: `databases/`, `shared_prefs/` and `app_webview/`. Inside
 * `app_webview/` the WebView's own databases (`Cookies`, `Web Data`)
 * are SQLite files and its local storage is a LevelDB directory, which
 * is a different thing entirely.
 */
export function classifyDataFile(path: string): DataFileKind {
  const name = path.split("/").pop() ?? path;
  if (path.includes("shared_prefs/") || path.endsWith(".xml")) return "prefs";
  if (path.includes("app_webview/")) {
    // The LevelDB directories are not readable as a database.
    if (name === "Local Storage" || name === "Session Storage") return "other";
    return "webview";
  }
  if (path.includes("databases/") || name.endsWith(".db")) return "database";
  return "other";
}

/** The app's files, grouped by kind. */
export interface AppFiles {
  databases: string[];
  prefs: string[];
  webview: string[];
  other: string[];
}

/** Group the file names the way the browser shows them. */
export function groupDataFiles(names: string[]): AppFiles {
  const groups: AppFiles = { databases: [], prefs: [], webview: [], other: [] };
  for (const name of names) {
    const kind = classifyDataFile(name);
    if (kind === "database") groups.databases.push(name);
    else if (kind === "prefs") groups.prefs.push(name);
    else if (kind === "webview") groups.webview.push(name);
    else groups.other.push(name);
  }
  return groups;
}

/**
 * Strip the parts of a statement that are not code.
 *
 * A string literal may contain the word "delete" without the statement
 * deleting anything, so the literals are removed before the statement
 * is looked at. Without this, a table called `deleted_items` would
 * make a plain SELECT look like a write.
 */
export function stripSqlLiterals(sql: string): string {
  return sql
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"(?:[^"]|"")*"/g, '""')
    .replace(/`(?:[^`]|``)*`/g, "``")
    .replace(/\[(?:^\]|[^\]])*\]/gm, "[]")
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ");
}

/** The keywords that change a database. */
const WRITE_KEYWORDS =
  /\b(insert|update|delete|drop|alter|create|replace|truncate|attach|detach|vacuum|reindex|pragma)\b/i;

/**
 * Is this statement safe to run?
 *
 * Two guards, and they are not equally important:
 *
 * 1. The statement filter. It catches the obvious — a DELETE typed by
 *    accident, or two statements smuggled into the box.
 * 2. The copy. The database the tool queries is a **copy in the
 *    browser**. Nothing the statement does is ever written back to the
 *    phone: the panel has no code path that pushes a database. So even
 *    a statement that slipped past the filter would change a file that
 *    is thrown away when the panel closes.
 *
 * The filter is the first line of defence, not the only one.
 */
export function isReadOnlySql(sql: string): boolean {
  const stripped = stripSqlLiterals(sql).trim();
  if (!stripped) return false;
  // One statement only. A trailing semicolon is fine.
  const withoutTail = stripped.replace(/;+\s*$/, "");
  if (withoutTail.includes(";")) return false;
  if (WRITE_KEYWORDS.test(withoutTail)) return false;
  const head = withoutTail.split(/[\s(]+/)[0]?.toLowerCase() ?? "";
  return head === "select" || head === "with" || head === "explain";
}

/**
 * The command that reads a file as base64.
 *
 * Under run-as the command runs as the app, so the path is relative to
 * the app's data directory — `run-as` chdirs into it.
 */
export function readBytesCommand(
  pkg: string,
  path: string,
  mode: AccessMode,
): string[] {
  const quoted = `'${path.replace(/'/g, "'\\''")}'`;
  if (mode === "run-as") {
    return ["sh", "-c", `run-as ${pkg} cat ${quoted} | base64`];
  }
  return ["sh", "-c", `cat ${quoted} | base64`];
}

/**
 * The command that writes a file back, as base64.
 *
 * `echo <base64> | base64 -d > <path>` is the portable way to write a
 * file from a shell that cannot be fed stdin. The base64 is a single
 * line, so it survives the shell's word splitting.
 */
export function writeBytesCommand(
  pkg: string,
  path: string,
  base64: string,
  mode: AccessMode,
): string[] {
  const quotedPath = `'${path.replace(/'/g, "'\\''")}'`;
  const payload = `'${base64}'`;
  if (mode === "run-as") {
    // run-as chdirs into the app's data directory, so the path is
    // relative there.
    const relative = path.replace(/^\/data\/data\/[^/]+\//, "");
    return [
      "sh",
      "-c",
      `run-as ${pkg} sh -c "echo ${payload} | base64 -d > '${relative.replace(/'/g, "'\\''")}'"`,
    ];
  }
  return ["sh", "-c", `echo ${payload} | base64 -d > ${quotedPath}`];
}

/** The data directory of a package. */
export function appDataDir(pkg: string): string {
  return `/data/data/${pkg}`;
}

/** Escape the five characters XML cares about. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** The inverse of {@link escapeXml}. */
export function unescapeXml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/**
 * The command that lists a directory.
 *
 * Under run-as the path is relative to the app's data directory, the
 * same way the write command is.
 */
export function listDirCommand(
  pkg: string,
  dir: string,
  mode: AccessMode,
): string[] {
  const quoted = `'${dir.replace(/'/g, "'\\''")}'`;
  if (mode === "run-as") {
    const relative = dir.replace(/^\/data\/data\/[^/]+\//, "");
    return ["sh", "-c", `run-as ${pkg} ls -1 '${relative.replace(/'/g, "'\\''")}'`];
  }
  return ["sh", "-c", `ls -1 ${quoted}`];
}

/** The command that asks the package manager about a package. */
export function packageInfoCommand(pkg: string): string[] {
  return ["sh", "-c", `dumpsys package ${pkg}`];
}
