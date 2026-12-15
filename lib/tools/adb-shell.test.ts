// The shell quoting of a command line.
//
// The ADB shell protocol sends the command as one line for the phone's
// shell to parse: the library joins the arguments with spaces and
// escapes nothing. An argument that is passed unquoted is therefore
// split at its own spaces by the phone's shell.
//
// That broke `sh -c` with a script — the script was split at its
// spaces and newlines, so `sh` ran the first word and nothing else,
// and the multi-line discovery command failed with a syntax error.
//
// The test runs the joined command line through a real shell, which is
// exactly what the phone does with it.
//
// Run: npx tsx lib/tools/adb-shell.test.ts

import { escapeArg } from "@yume-chan/adb";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { DISCOVER_COMMAND, parseDiscover, buildNodes } from "./freq";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

/** The command line the phone receives. */
function deviceCommandLine(args: readonly string[]): string {
  return args.map(escapeArg).join(" ");
}

/** Run a command line the way the phone's shell would. */
function runOnDevice(commandLine: string): string {
  const dir = mkdtempSync(join(tmpdir(), "adb-shell-"));
  const file = join(dir, "cmd.sh");
  writeFileSync(file, commandLine);
  try {
    return execFileSync("sh", [file], { encoding: "utf8" });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

console.log("a script with spaces in it");

{
  const script = "echo one; echo two";
  const quoted = runOnDevice(deviceCommandLine(["sh", "-c", script]));
  ok(quoted.trim() === "one\ntwo", "the whole script runs", JSON.stringify(quoted));

  // What the unquoted form did: the phone's shell split the script at
  // its spaces and ran the first word only.
  const unquoted = runOnDevice(["sh", "-c", script].join(" "));
  ok(
    unquoted.trim() !== "one\ntwo",
    "the unquoted form really is broken",
    JSON.stringify(unquoted),
  );
}

console.log("a script with newlines in it");

{
  const script = "echo a\necho b";
  const quoted = runOnDevice(deviceCommandLine(["sh", "-c", script]));
  ok(quoted.trim() === "a\nb", "both lines run", JSON.stringify(quoted));

  const unquoted = runOnDevice(["sh", "-c", script].join(" "));
  ok(
    unquoted.trim() !== "a\nb",
    "the unquoted form really is broken",
    JSON.stringify(unquoted),
  );
}

console.log("a value with a space in it");

{
  const quoted = runOnDevice(deviceCommandLine(["printf", "%s", "a b c"]));
  ok(quoted === "a b c", "the value arrives whole", JSON.stringify(quoted));

  const unquoted = runOnDevice(["printf", "%s", "a b c"].join(" "));
  ok(unquoted !== "a b c", "the unquoted form really is broken", JSON.stringify(unquoted));
}

console.log("a value with a quote in it");

{
  const quoted = runOnDevice(
    deviceCommandLine(["printf", "%s", `it's "quoted"`]),
  );
  ok(quoted === `it's "quoted"`, "the value arrives whole", JSON.stringify(quoted));
}

console.log("the root capability probe");

{
  // `command -v su` is how the tool asks whether the phone has a
  // `su`. Unquoted, the phone's shell split it and `sh` ran the
  // `command` builtin with no arguments, so the answer was always
  // empty and the root switch never offered the Magisk path.
  const quoted = runOnDevice(
    deviceCommandLine(["sh", "-c", "command -v sh 2>/dev/null"]),
  );
  ok(quoted.trim().endsWith("/sh"), "the path comes back", JSON.stringify(quoted));

  const unquoted = runOnDevice(["sh", "-c", "command -v sh 2>/dev/null"].join(" "));
  ok(
    unquoted.trim() !== quoted.trim(),
    "the unquoted form really is broken",
    JSON.stringify(unquoted),
  );
}

console.log("the frequency lab's discovery command");

{
  // The command only finds something on a machine with a cpufreq
  // directory, so this is skipped elsewhere.
  const hasCpuFreq = existsSync("/sys/devices/system/cpu/cpufreq");
  const output = runOnDevice(deviceCommandLine(["sh", "-c", DISCOVER_COMMAND]));
  if (!hasCpuFreq) {
    ok(output.trim() === "", "nothing to find here, and no error", output.slice(0, 120));
  } else {
    const nodes = buildNodes(parseDiscover(output));
    ok(nodes.length > 0, "the nodes are found", String(nodes.length));
    ok(
      nodes.every((node) => node.currentPath !== undefined),
      "every node knows its file",
    );
    ok(
      nodes.every((node) => node.unit === "kHz" || node.unit === "Hz"),
      "every node knows its unit",
    );
  }
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
