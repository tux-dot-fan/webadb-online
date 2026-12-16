/**
 * The crash collector.
 *
 * A phone keeps a record of its own crashes, in three places:
 *
 * - **The crash buffer.** `logcat -b crash -d` holds the last few
 *   crashes in full: the signal, the registers, the backtrace, the
 *   Java exception. It is a ring buffer, so old crashes fall out.
 * - **Dropbox.** `dumpsys dropbox --print` holds the system's own
 *   crash entries, with the tags `system_app_crash`, `data_app_crash`
 *   and `SYSTEM_TOMBSTONE`. It survives a reboot.
 * - **The tombstones.** `/data/tombstones/` holds the native crash
 *   files, one per crash. It needs root, and the phone's own users
 *   cannot read it.
 *
 * The interesting part is grouping. Two hundred crashes are usually
 * five bugs, each seen forty times, and the thing that tells them
 * apart is the top of the stack: the first frame that belongs to the
 * app rather than to the framework.
 */

/** One frame of a stack trace. */
export interface CrashFrame {
  /** The frame's number, as the crash reported it. */
  index: number;
  /** The symbol, e.g. "com.example.MainActivity.onCreate". */
  symbol: string;
  /** The source file, e.g. "MainActivity.java". */
  file: string;
  /** The line, when the crash says. */
  line: number | null;
  /** The library, for a native frame. */
  library: string | null;
  /** The offset, for a native frame. */
  offset: string | null;
  /** Is this the app's own code, rather than the framework's? */
  appFrame: boolean;
}

/** One crash. */
export interface CrashEntry {
  /** A stable id, so the list can be keyed. */
  id: string;
  /** How it was found. */
  source: "crashBuffer" | "dropbox" | "tombstone";
  /** Java or native. */
  kind: "java" | "native";
  /** The app it belongs to. */
  process: string;
  /** The process id, when the crash says. */
  pid: number | null;
  /** The thread it happened on. */
  thread: string | null;
  /** The exception class, for a Java crash. */
  exception: string | null;
  /** The exception's message. */
  message: string | null;
  /** The signal, for a native crash. */
  signal: string | null;
  /** The address that faulted. */
  faultAddress: string | null;
  /** The time the crash reported. */
  timestamp: string | null;
  /** The stack. */
  frames: CrashFrame[];
  /** The raw text, exactly as the phone printed it. */
  raw: string;
}

/** A group of crashes that share a signature. */
export interface CrashGroup {
  /** The key the crashes are grouped by. */
  signature: string;
  /** The human label. */
  label: string;
  /** The crashes in the group, newest first. */
  entries: CrashEntry[];
}

/** The logcat prefix, which is not part of the message. */
const LOGCAT_PREFIX =
  /^\d\d-\d\d \d\d:\d\d:\d\d\.\d+\s+\d+\s+\d+\s+[VDIWEF]\s+[^:]*:\s?/;

/**
 * Strip the logcat prefix off every line.
 *
 * `logcat -v threadtime` prints the time, the pid, the tid, the level
 * and the tag before the message. The message is the interesting part.
 */
export function stripLogcatPrefix(output: string): string[] {
  return output.split("\n").map((line) => line.replace(LOGCAT_PREFIX, ""));
}

/** Is this frame the app's own code rather than the framework's? */
export function isAppFrame(symbol: string): boolean {
  const prefixes = [
    "android.",
    "androidx.",
    "java.",
    "javax.",
    "kotlin.",
    "kotlinx.",
    "com.android.",
    "dalvik.",
    "libcore.",
    "sun.",
    "jdk.",
  ];
  return !prefixes.some((prefix) => symbol.startsWith(prefix));
}

/**
 * The frames of a Java stack trace.
 *
 * A Java frame looks like:
 *
 *     at com.example.MainActivity.onCreate(MainActivity.java:42)
 *
 * and a "caused by" frame like:
 *
 *     at com.example.Foo.bar(Foo.java:7) [SOURCE]
 */
export function parseJavaFrames(lines: string[]): CrashFrame[] {
  const frames: CrashFrame[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("at ")) continue;
    const body = trimmed.slice(3).replace(/\s*\[SOURCE\]$/, "").trim();
    const match = body.match(/^([\w$.]+)\(([^:)]*)(?::(\d+))?\)$/);
    if (!match) continue;
    frames.push({
      index: frames.length,
      symbol: match[1],
      file: match[2],
      line: match[3] ? Number(match[3]) : null,
      library: null,
      offset: null,
      appFrame: isAppFrame(match[1]),
    });
  }
  return frames;
}

/**
 * The frames of a native backtrace.
 *
 * A native frame looks like:
 *
 *     #00 pc 000000000004a2b8  /apex/com.android.runtime/lib64/bionic/libc.so (offset 0x2a000)
 *
 * The library path is the useful part: it says whether the crash was
 * in the app's own .so or in the system's.
 */
export function parseNativeFrames(lines: string[]): CrashFrame[] {
  const frames: CrashFrame[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(
      /^#(\d+)\s+pc\s+([0-9a-f]+)\s+(\S+)(?:\s+\(BuildId:\s*([^)]*)\))?(?:\s+\(offset\s+([^)]*)\))?/,
    );
    if (!match) continue;
    const library = match[3];
    frames.push({
      index: Number(match[1]),
      symbol: library,
      file: library,
      line: null,
      library,
      offset: match[5] ?? null,
      // A frame in the app's own directory is the app's code; one in
      // /apex or /system is the platform's.
      appFrame: library.startsWith("/data/app/") || library.startsWith("/data/data/"),
    });
  }
  return frames;
}

/** The exception class and its message, from a Java crash. */
export function parseJavaException(lines: string[]): {
  exception: string | null;
  message: string | null;
} {
  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(
      /^(?:Caused by:\s*)?([a-z][\w.$]*(?:Exception|Error|Throwable))(?::\s*(.*))?$/,
    );
    if (match) {
      return { exception: match[1], message: match[2]?.trim() || null };
    }
  }
  return { exception: null, message: null };
}

/** The signal and the address, from a native crash. */
export function parseNativeSignal(lines: string[]): {
  signal: string | null;
  faultAddress: string | null;
} {
  for (const line of lines) {
    const match = line.trim().match(
      /^signal\s+(\d+)\s*\(([^)]+)\).*?fault addr\s+(\S+)/,
    );
    if (match) return { signal: match[2], faultAddress: match[3] };
  }
  return { signal: null, faultAddress: null };
}

/** The process, the pid and the thread, from a native crash. */
export function parseNativeProcess(lines: string[]): {
  process: string;
  pid: number | null;
  thread: string | null;
} {
  let process = "";
  let pid: number | null = null;
  let thread: string | null = null;
  for (const line of lines) {
    const match = line.match(/pid:\s*(\d+),\s*tid:\s*(\d+),\s*name:\s*(\S+)/);
    if (match) {
      pid = Number(match[1]);
      thread = match[2];
      process = match[3];
    }
    const cmd = line.match(/^Cmd line:\s*(\S+)/);
    if (cmd) process = cmd[1];
  }
  return { process, pid, thread };
}

/** The process and the pid, from a Java crash. */
export function parseJavaProcess(lines: string[]): {
  process: string;
  pid: number | null;
  thread: string | null;
} {
  let process = "";
  let pid: number | null = null;
  let thread: string | null = null;
  for (const line of lines) {
    const match = line.match(/^Process:\s*([^,]+),\s*PID:\s*(\d+)/);
    if (match) {
      process = match[1].trim();
      pid = Number(match[2]);
    }
    const fatal = line.match(/^FATAL EXCEPTION:\s*(.*)$/);
    if (fatal) thread = fatal[1].trim() || null;
  }
  return { process, pid, thread };
}

/** The timestamp, from a crash's own header. */
export function parseCrashTimestamp(lines: string[]): string | null {
  for (const line of lines) {
    const match = line.match(/^Timestamp:\s*(.+)$/);
    if (match) return match[1].trim();
  }
  return null;
}

/**
 * Split the crash buffer into entries.
 *
 * A native crash opens with a line of asterisks and a Java crash
 * opens with "FATAL EXCEPTION". Both run until the next one starts.
 */
export function splitCrashBuffer(output: string): string[][] {
  const lines = stripLogcatPrefix(output);
  const blocks: string[][] = [];
  let current: string[] | null = null;

  const flush = () => {
    if (current && current.length > 1) blocks.push(current);
    current = null;
  };

  const asteriskLines = (block: string[] | null) =>
    block ? block.filter((l) => l.trim().startsWith("*** *** ***")).length : 0;

  // What the block being read is: a Java crash or a native one.
  let kind: "java" | "native" | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    const isAsterisk = trimmed.startsWith("*** *** ***");
    const isJavaStart = trimmed.startsWith("FATAL EXCEPTION");
    if (isJavaStart) {
      flush();
      current = [line];
      kind = "java";
      continue;
    }
    if (isAsterisk) {
      // A native crash opens with one asterisk line and closes its
      // header with a second one. Anything else starts the next
      // crash.
      if (kind === "native" && asteriskLines(current) < 2) {
        current!.push(line);
        continue;
      }
      flush();
      current = [line];
      kind = "native";
      continue;
    }
    if (!current) continue;
    current.push(line);
  }
  flush();
  return blocks;
}

/**
 * Read the crash buffer.
 *
 * Every crash it finds becomes one entry, with the stack parsed into
 * frames and the raw text kept.
 */
export function parseCrashBuffer(output: string): CrashEntry[] {
  const entries: CrashEntry[] = [];
  const blocks = splitCrashBuffer(output);
  for (const block of blocks) {
    const text = block.join("\n");
    const isNative = text.includes("signal ") || text.includes("backtrace:");
    const processInfo = isNative ? parseNativeProcess(block) : parseJavaProcess(block);
    const { exception, message } = isNative
      ? { exception: null, message: null }
      : parseJavaException(block);
    const { signal, faultAddress } = isNative
      ? parseNativeSignal(block)
      : { signal: null, faultAddress: null };
    const frames = isNative ? parseNativeFrames(block) : parseJavaFrames(block);
    if (!isNative && !exception && frames.length === 0) continue;
    entries.push({
      id: `crash-${entries.length}`,
      source: "crashBuffer",
      kind: isNative ? "native" : "java",
      process: processInfo.process,
      pid: processInfo.pid,
      thread: processInfo.thread,
      exception,
      message,
      signal,
      faultAddress,
      timestamp: parseCrashTimestamp(block),
      frames,
      raw: text,
    });
  }
  return entries;
}

/**
 * The signature of a crash: what makes two crashes the same bug.
 *
 * For a Java crash it is the exception and the first frame of the
 * app's own code. For a native crash it is the signal and the first
 * frame in the app's own library.
 */
export function crashSignature(entry: CrashEntry): string {
  const top = entry.frames.find((frame) => frame.appFrame);
  if (entry.kind === "java") {
    const exception = entry.exception ?? "Throwable";
    return top ? `${exception} · ${top.symbol}` : exception;
  }
  const signal = entry.signal ?? "SIGSEGV";
  return top ? `${signal} · ${top.library}` : signal;
}

/** The human label of a signature. */
export function crashLabel(entry: CrashEntry): string {
  const top = entry.frames.find((frame) => frame.appFrame);
  if (entry.kind === "java") {
    const exception = entry.exception ?? "Unknown error";
    return top
      ? `${exception} at ${top.symbol}${top.file ? ` (${top.file}${top.line ? `:${top.line}` : ""})` : ""}`
      : exception;
  }
  const signal = entry.signal ?? "Native crash";
  return top ? `${signal} in ${top.library}` : signal;
}

/**
 * Group the crashes by their signature.
 *
 * The groups are ordered by how often they happen, because the crash
 * that happens forty times is the one worth fixing.
 */
export function groupBySignature(entries: CrashEntry[]): CrashGroup[] {
  const groups = new Map<string, CrashGroup>();
  for (const entry of entries) {
    const signature = crashSignature(entry);
    const existing = groups.get(signature);
    if (existing) {
      existing.entries.push(entry);
    } else {
      groups.set(signature, {
        signature,
        label: crashLabel(entry),
        entries: [entry],
      });
    }
  }
  return [...groups.values()].sort(
    (a, b) => b.entries.length - a.entries.length || a.signature.localeCompare(b.signature),
  );
}

/**
 * The stack, laid out for a human.
 *
 * The app's own frames are marked, because those are the ones that
 * can be fixed — the framework frames above them are not.
 */
export function beautifyStack(entry: CrashEntry): string[] {
  const lines: string[] = [];
  if (entry.kind === "java") {
    lines.push(
      entry.exception
        ? `${entry.exception}${entry.message ? `: ${entry.message}` : ""}`
        : entry.message ?? "",
    );
  } else {
    const signal = entry.signal ? `signal ${entry.signal}` : "native crash";
    lines.push(
      `${signal}${entry.faultAddress ? ` at ${entry.faultAddress}` : ""}${
        entry.process ? ` in ${entry.process}` : ""
      }`,
    );
  }
  for (const frame of entry.frames) {
    const where = frame.line ? `${frame.file}:${frame.line}` : frame.file;
    lines.push(`    at ${frame.symbol} (${where})`);
  }
  return lines.filter((line) => line.length > 0);
}

/** A CSV of the crashes: one row per crash. */
export function toCsv(entries: CrashEntry[]): string {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const rows = entries.map((entry) =>
    [
      entry.timestamp ?? "",
      entry.process,
      entry.kind,
      entry.exception ?? entry.signal ?? "",
      entry.message ?? "",
      crashSignature(entry),
    ]
      .map(escape)
      .join(","),
  );
  return ["time,package,kind,error,message,signature", ...rows].join("\n");
}

/** The JSON of the crashes, grouped. */
export function toJson(groups: CrashGroup[]): string {
  return JSON.stringify(
    {
      generated: new Date().toISOString(),
      groups: groups.map((group) => ({
        signature: group.signature,
        label: group.label,
        occurrences: group.entries.length,
        crashes: group.entries.map((entry) => ({
          source: entry.source,
          kind: entry.kind,
          process: entry.process,
          pid: entry.pid,
          thread: entry.thread,
          timestamp: entry.timestamp,
          exception: entry.exception,
          message: entry.message,
          signal: entry.signal,
          faultAddress: entry.faultAddress,
          stack: beautifyStack(entry),
          raw: entry.raw,
        })),
      })),
    },
    null,
    2,
  );
}

/**
 * The dropbox entries.
 *
 * `dumpsys dropbox --print` prints each entry with a header and its
 * body. The header carries the tag, the process and the time.
 */
export function parseDropbox(output: string): CrashEntry[] {
  const entries: CrashEntry[] = [];
  const lines = stripLogcatPrefix(output);
  let current: string[] = [];

  const flush = () => {
    if (current.length === 0) return;
    const text = current.join("\n");
    const header = current.find((line) => line.includes("Drop box"));
    if (!header) {
      current = [];
      return;
    }
    const tag = header.match(/Drop box:\s*([\w_]+)/)?.[1] ?? "";
    // The process and the time are their own lines, under the header.
    const process =
      current.find((line) => line.startsWith("Process:"))?.match(/Process:\s*(\S+)/)?.[1] ??
      "";
    const time =
      current.find((line) => line.startsWith("Time:"))?.match(/Time:\s*(.+)$/)?.[1]?.trim() ??
      null;
    if (!/crash|tombstone|anr/i.test(tag)) {
      current = [];
      return;
    }
    const body = current.filter((line) => !line.includes("Drop box"));
    const native = body.some((line) => line.includes("signal "));
    const { exception, message } = native
      ? { exception: null, message: null }
      : parseJavaException(body);
    const { signal, faultAddress } = native
      ? parseNativeSignal(body)
      : { signal: null, faultAddress: null };
    const frames = native ? parseNativeFrames(body) : parseJavaFrames(body);
    entries.push({
      id: `dropbox-${entries.length}`,
      source: "dropbox",
      kind: native ? "native" : "java",
      process,
      pid: null,
      thread: null,
      exception,
      message,
      signal,
      faultAddress,
      timestamp: time,
      frames,
      raw: text,
    });
    current = [];
  };

  for (const line of lines) {
    if (line.includes("Drop box")) flush();
    current.push(line);
  }
  flush();
  return entries;
}

/**
 * The tombstone files.
 *
 * `ls /data/tombstones` lists them. Reading their contents needs
 * root, so the tool only lists them unless the shell happens to have
 * the rights.
 */
export function parseTombstoneList(output: string): string[] {
  const names: string[] = [];
  for (const line of output.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const name = trimmed.split(/\s+/).pop() ?? "";
    if (!name.startsWith("tombstone_")) continue;
    names.push(name);
  }
  return names.sort();
}

/**
 * A tombstone's own header.
 *
 * The file starts with:
 *
 *     *** *** *** *** *** *** *** *** *** *** *** *** *** *** ***
 *     Build fingerprint: '...'
 */
export function parseTombstone(output: string): CrashEntry {
  const lines = stripLogcatPrefix(output);
  const { signal, faultAddress } = parseNativeSignal(lines);
  const { process, pid, thread } = parseNativeProcess(lines);
  return {
    id: `tombstone-${process || "unknown"}`,
    source: "tombstone",
    kind: "native",
    process,
    pid,
    thread,
    exception: null,
    message: null,
    signal,
    faultAddress,
    timestamp: parseCrashTimestamp(lines),
    frames: parseNativeFrames(lines),
    raw: output,
  };
}
