// The crash collector's parsing.
//
// The crash buffer is the interesting source: it holds the whole
// crash, and the grouping is what turns two hundred crashes into five
// bugs.
//
// Run: npx tsx lib/tools/crash.test.ts

import {
  beautifyStack,
  crashSignature,
  groupBySignature,
  isAppFrame,
  parseCrashBuffer,
  parseDropbox,
  parseJavaException,
  parseJavaFrames,
  parseNativeFrames,
  parseNativeSignal,
  parseTombstoneList,
  stripLogcatPrefix,
  toCsv,
  toJson,
} from "./crash";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

const JAVA_CRASH = [
  "01-15 10:22:31.004  4321  4321 E AndroidRuntime: FATAL EXCEPTION: main",
  "01-15 10:22:31.004  4321  4321 E AndroidRuntime: Process: com.example.app, PID: 4321",
  "01-15 10:22:31.004  4321  4321 E AndroidRuntime: java.lang.NullPointerException: Attempt to read from field 'items' on a null object reference",
  "01-15 10:22:31.004  4321  4321 E AndroidRuntime: \tat com.example.app.MainActivity.onCreate(MainActivity.java:42)",
  "01-15 10:22:31.004  4321  4321 E AndroidRuntime: \tat android.os.Looper.loop(Looper.java:294)",
  "01-15 10:22:31.004  4321  4321 E AndroidRuntime: \tat android.app.ActivityThread.main(ActivityThread.java:7865)",
  "01-15 10:22:31.004  4321  4321 E AndroidRuntime: Caused by: java.lang.RuntimeException: wrapped",
  "01-15 10:22:31.005  4321  4321 E AndroidRuntime: \tat com.example.app.Repo.load(Repo.java:17)",
].join("\n");

const NATIVE_CRASH = [
  "01-15 10:25:02.900  5000  5000 F DEBUG   : *** *** *** *** *** *** *** *** *** *** *** *** *** *** *** ***",
  "01-15 10:25:02.900  5000  5000 F DEBUG   : Build fingerprint: 'google/redfin'",
  "01-15 10:25:02.900  5000  5000 F DEBUG   : Timestamp: 2026-01-15 10:25:02.900000000+00:00",
  "01-15 10:25:02.900  5000  5000 F DEBUG   : pid: 5000, tid: 5000, name: com.example.game  >>> com.example.game <<<",
  "01-15 10:25:02.900  5000  5000 F DEBUG   : Cmd line: com.example.game",
  "01-15 10:25:02.900  5000  5000 F DEBUG   : *** *** *** *** *** *** *** *** *** *** *** *** *** *** *** ***",
  "01-15 10:25:02.900  5000  5000 F DEBUG   : signal 11 (SIGSEGV), code 1 (SEGV_MAPERR), fault addr 0x0",
  "01-15 10:25:02.900  5000  5000 F DEBUG   : backtrace:",
  "01-15 10:25:02.900  5000  5000 F DEBUG  :       #00 pc 000000000004a2b8  /apex/com.android.runtime/lib64/bionic/libc.so (offset 0x2a000)",
  "01-15 10:25:02.900  5000  5000 F DEBUG  :       #01 pc 0000000000012344  /data/app/~~aBc==/com.example.game-1/lib/arm64/libgame.so (BuildId: 1234) (offset 0x1000)",
].join("\n");

console.log("the logcat prefix");

{
  const lines = stripLogcatPrefix(
    "01-15 10:22:31.004  4321  4321 E AndroidRuntime: FATAL EXCEPTION: main",
  );
  ok(lines[0] === "FATAL EXCEPTION: main", "the prefix is stripped", lines[0]);
}

console.log("a Java crash");

{
  const entries = parseCrashBuffer(JAVA_CRASH);
  ok(entries.length === 1, "one crash is found", String(entries.length));
  const entry = entries[0];
  ok(entry.kind === "java", "it is a Java crash");
  ok(entry.process === "com.example.app", "the process is read", entry.process);
  ok(entry.pid === 4321, "the pid is read");
  ok(entry.thread === "main", "the thread is read");
  ok(
    entry.exception === "java.lang.NullPointerException",
    "the exception is read",
    String(entry.exception),
  );
  ok(
    entry.message === "Attempt to read from field 'items' on a null object reference",
    "the message is read",
    String(entry.message),
  );
  ok(entry.frames.length === 4, "every frame is read, the cause included", String(entry.frames.length));
  ok(
    entry.frames[0].symbol === "com.example.app.MainActivity.onCreate",
    "the symbol is read",
  );
  ok(entry.frames[0].file === "MainActivity.java", "the file is read");
  ok(entry.frames[0].line === 42, "the line is read");
  ok(entry.frames[0].appFrame, "the app's own frame is marked");
  ok(!entry.frames[1].appFrame, "a framework frame is not the app's");
}

console.log("a native crash");

{
  const entries = parseCrashBuffer(NATIVE_CRASH);
  ok(entries.length === 1, "one crash is found", String(entries.length));
  const entry = entries[0];
  ok(entry.kind === "native", "it is a native crash");
  ok(entry.process === "com.example.game", "the process is read", entry.process);
  ok(entry.signal === "SIGSEGV", "the signal is read", String(entry.signal));
  ok(entry.faultAddress === "0x0", "the address is read");
  ok(entry.timestamp === "2026-01-15 10:25:02.900000000+00:00", "the time is read");
  ok(entry.frames.length === 2, "every frame is read", String(entry.frames.length));
  ok(entry.frames[0].appFrame === false, "a platform library is not the app's");
  ok(entry.frames[1].appFrame, "the app's own library is marked");
}

console.log("several crashes");

{
  const output = [JAVA_CRASH, NATIVE_CRASH, JAVA_CRASH].join("\n");
  const entries = parseCrashBuffer(output);
  ok(entries.length === 3, "every crash is found", String(entries.length));
  ok(entries[0].kind === "java", "the first is Java");
  ok(entries[1].kind === "native", "the second is native");
  ok(entries[2].kind === "java", "the third is Java");
}

console.log("the signature");

{
  const entries = parseCrashBuffer([JAVA_CRASH, JAVA_CRASH, NATIVE_CRASH].join("\n"));
  ok(
    crashSignature(entries[0]) ===
      "java.lang.NullPointerException · com.example.app.MainActivity.onCreate",
    "a Java crash is signed by its exception and its top app frame",
    crashSignature(entries[0]),
  );
  ok(
    crashSignature(entries[2]) ===
      "SIGSEGV · /data/app/~~aBc==/com.example.game-1/lib/arm64/libgame.so",
    "a native crash is signed by its signal and its top app library",
    crashSignature(entries[2]),
  );

  const groups = groupBySignature(entries);
  ok(groups.length === 2, "two groups", String(groups.length));
  ok(groups[0].entries.length === 2, "the repeated crash is in one group");
  ok(groups[0].entries.length >= groups[1].entries.length, "the groups are ordered");
  ok(
    groups[0].label.includes("MainActivity.java:42"),
    "the label points at the line",
    groups[0].label,
  );
}

console.log("the stack");

{
  const entry = parseCrashBuffer(JAVA_CRASH)[0];
  const stack = beautifyStack(entry);
  ok(stack[0].startsWith("java.lang.NullPointerException"), "the error is first");
  ok(stack[1].includes("MainActivity.onCreate (MainActivity.java:42)"), "the frame is laid out");
  ok(stack.length === 5, "every line is there", String(stack.length));
}

console.log("the export");

{
  const entries = parseCrashBuffer([JAVA_CRASH, NATIVE_CRASH].join("\n"));
  const csv = toCsv(entries);
  ok(csv.split("\n").length === 3, "the CSV has a header and a row per crash");
  ok(csv.startsWith("time,package,kind,error,message,signature"), "the header is right");
  ok(csv.includes('"com.example.app"'), "the package is in the row");

  const json = JSON.parse(toJson(groupBySignature(entries)));
  ok(json.groups.length === 2, "the JSON has the groups");
  ok(json.groups[0].crashes[0].stack.length > 0, "the stack is in the JSON");
  ok(typeof json.generated === "string", "the JSON says when it was made");
}

console.log("dropbox");

{
  const output = [
    "Drop box: system_app_crash",
    "Process: com.example.app",
    "Time: 2026-01-15 10:22:31.000",
    "java.lang.IllegalStateException: broken",
    "\tat com.example.app.Repo.load(Repo.java:17)",
    "Drop box: data_app_native_crash",
    "Process: com.example.game",
    "Time: 2026-01-15 10:25:02.000",
    "signal 11 (SIGSEGV), code 1 (SEGV_MAPERR), fault addr 0x0",
  ].join("\n");
  const entries = parseDropbox(output);
  ok(entries.length === 2, "both entries are read", String(entries.length));
  ok(entries[0].process === "com.example.app", "the process is read");
  ok(entries[0].exception === "java.lang.IllegalStateException", "the error is read");
  ok(entries[1].kind === "native", "the native one is native");
  ok(entries[1].signal === "SIGSEGV", "the signal is read");

  // An entry that is not a crash is skipped.
  const other = parseDropbox(
    ["Drop box: system_app_freeze", "Process: com.example.app", "Time: x"].join("\n"),
  );
  ok(other.length === 0, "a freeze is not a crash");
}

console.log("the tombstones");

{
  const listing = [
    "total 24",
    "drwxrwx--x 2 root root 4096 Jan 15 10:25 tombstone_01",
    "-rw-r----- 1 root root 8123 Jan 15 10:25 tombstone_02",
    "drwxrwx--x 2 root root 4096 Jan 15 10:25 other",
  ].join("\n");
  const names = parseTombstoneList(listing);
  ok(names.length === 2, "the tombstones are listed", String(names.length));
  ok(names[0] === "tombstone_01", "the first is right");
  ok(names[1] === "tombstone_02", "the second is right");
  ok(!names.includes("other"), "a directory that is not a tombstone is skipped");
}

console.log("the small pieces");

{
  ok(isAppFrame("com.example.app.Main"), "an app frame is the app's");
  ok(!isAppFrame("android.os.Looper"), "a framework frame is not");
  ok(!isAppFrame("kotlin.collections.CollectionsKt"), "a Kotlin frame is not");

  const frames = parseJavaFrames(["\tat com.example.A.b(A.kt:1) [SOURCE]"]);
  ok(frames.length === 1, "the SOURCE marker is handled");
  ok(frames[0].file === "A.kt", "the file is right");

  const nativeFrames = parseNativeFrames([
    "#00 pc 000000000004a2b8  /apex/x/libc.so (offset 0x2a000)",
  ]);
  ok(nativeFrames[0].offset === "0x2a000", "the offset is read");

  const { exception, message } = parseJavaException([
    "Caused by: java.lang.RuntimeException: wrapped",
  ]);
  ok(exception === "java.lang.RuntimeException", "a cause is read");
  ok(message === "wrapped", "a cause's message is read");

  const signal = parseNativeSignal(["signal 6 (SIGABRT), code 2, fault addr 0x1234"]);
  ok(signal.signal === "SIGABRT", "the signal is read");
  ok(signal.faultAddress === "0x1234", "the address is read");
}

if (failures > 0) {
  console.error(`\n${failures} crash check(s) failed`);
  process.exit(1);
}
console.log("\nAll crash checks passed.");
