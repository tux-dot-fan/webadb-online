// Root mode against a fake device.
//
// The interesting parts cannot be checked on a real phone from here:
// that every command is rewritten to `su -c '…'`, that the quoting
// survives a path with a space, and that the sync replacement parses
// `stat` output back into the shape the Sync API promises.
//
// Run: npx tsx lib/root-mode.test.ts

import { installRootTransport } from "./root-mode";

/* ── a very small shell-quoting pair, mirroring what goes over ADB ───── */

function unquote(text: string): string {
  // Reverse of escapeArg: `'…'` with embedded quotes written as '\''.
  if (!text.startsWith("'") || !text.endsWith("'")) return text;
  return text.slice(1, -1).replace(/'\\''/g, "'");
}

/* ── the fake device ────────────────────────────────────────────────── */

interface FakeNode {
  content?: Uint8Array;
  mode: number;
  mtime: number;
}

class FakeDevice {
  nodes = new Map<string, FakeNode>();
  commands: string[] = [];

  constructor() {
    this.dir("/sdcard");
    this.file("/sdcard/notes.md", "hello root\n");
    this.file("/sdcard/My Stuff.txt", "with a space");
    this.file("/sdcard/a|b.txt", "pipe in the name");
    this.dir("/data", 0o40700);
    this.dir("/data/local");
    this.file("/data/local/secret", "root only");
  }

  dir(path: string, mode = 0o40755) {
    this.nodes.set(path, { mode, mtime: 1700000000 });
  }

  file(path: string, text: string, mode = 0o100644) {
    this.nodes.set(path, {
      content: new TextEncoder().encode(text),
      mode,
      mtime: 1700000001,
    });
  }

  /** Run one command line the way a device shell would. */
  run(command: string): Result {
    // Everything the root transport sends is `su -c '<script>'`.
    const m = command.match(/^su -c (.+)$/);
    if (!m) {
      // Not root-wrapped. Only `id -u` is expected here.
      if (command.trim() === "id -u") return ok("2000\n");
      return fail(`fake device: unexpected plain command: ${command}`);
    }
    const script = unquote(m[1]);

    if (script.startsWith("cd ")) return this.listDirectory(script);
    if (script.startsWith("cat -- ")) return this.readFile(script);
    if (script.startsWith("chmod ") || script.startsWith("touch ")) return ok("");
    if (script.trim() === "id -u") return ok("0\n");
    return fail(`fake device: unexpected script: ${script}`);
  }

  private listDirectory(script: string): Result {
    // cd '<path>' && for f in …; do … stat …
    const path = unquote(script.slice(3, script.indexOf(" && ")));
    const node = this.nodes.get(path);
    if (!node || (node.mode >> 12) !== 4) {
      return fail(`sh: cd: ${path}: No such file or directory`);
    }
    const prefix = path === "/" ? "/" : `${path}/`;
    const lines: string[] = [];
    for (const [full, n] of this.nodes) {
      if (!full.startsWith(prefix)) continue;
      const name = full.slice(prefix.length);
      if (!name || name.includes("/")) continue;
      // `%f` is the raw mode in hex, `%n` the name.
      lines.push(`${n.mode.toString(16)}|${n.content?.byteLength ?? 4096}|${n.mtime}|${name}`);
    }
    return ok(lines.join("\n") + "\n");
  }

  private readFile(script: string): Result {
    const path = unquote(script.slice("cat -- ".length));
    const node = this.nodes.get(path);
    if (!node?.content) return fail(`cat: ${path}: No such file or directory`);
    return { stdout: node.content, stderr: new Uint8Array(), exitCode: 0 };
  }

  /** Resolve a write target: `cat > '<path>'`. */
  writeTarget(script: string): string {
    return unquote(script.slice("cat > ".length));
  }
}

interface Result {
  stdout: string | Uint8Array;
  stderr: string | Uint8Array;
  exitCode: number;
}

function ok(stdout: string): Result {
  return { stdout, stderr: "", exitCode: 0 };
}

function fail(stderr: string): Result {
  return { stdout: "", stderr, exitCode: 1 };
}

function bytes(v: string | Uint8Array): Uint8Array {
  return typeof v === "string" ? new TextEncoder().encode(v) : v;
}

/** A `spawn()` result: a promise of the process that also has `wait()`. */
function spawnResult(device: FakeDevice, command: string) {
  device.commands.push(command);
  const script = command.match(/^su -c (.+)$/);
  const inner = script ? unquote(script[1]) : command;
  const writing = inner.startsWith("cat > ");

  const result = writing
    ? ok("")
    : device.run(command);

  const out = bytes(result.stdout);
  const err = bytes(result.stderr);

  const received: Uint8Array[] = [];
  const proc = {
    stdin: new WritableStream<Uint8Array>({
      write: (chunk) => {
        received.push(chunk);
        if (writing) {
          device.nodes.set(device.writeTarget(inner), {
            content: concat(received),
            mode: 0o100644,
            mtime: 1700000002,
          });
        }
      },
    }),
    stdout: new ReadableStream<Uint8Array>({
      start(controller) {
        if (out.byteLength) controller.enqueue(out);
        controller.close();
      },
    }),
    stderr: new ReadableStream<Uint8Array>({
      start(controller) {
        if (err.byteLength) controller.enqueue(err);
        controller.close();
      },
    }),
    exited: Promise.resolve(result.exitCode),
  };

  const promise = Promise.resolve(proc) as Promise<typeof proc> & {
    wait(): { toString(): Promise<{ stdout: string; stderr: string; exitCode: number }> };
  };
  promise.wait = () => ({
    toString: async () => ({
      stdout: new TextDecoder().decode(out),
      stderr: new TextDecoder().decode(err),
      exitCode: result.exitCode,
    }),
  });
  return promise;
}

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((n, c) => n + c.byteLength, 0);
  const all = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return all;
}

function makeFakeAdb(device: FakeDevice) {
  const shell = {
    isSupported: true,
    spawn: (args: readonly string[] | string) =>
      spawnResult(device, typeof args === "string" ? args : args.join(" ")),
    pty: async (options?: { command?: readonly string[] | string }) => {
      device.commands.push(
        `PTY ${typeof options?.command === "string" ? options.command : (options?.command ?? []).join(" ")}`,
      );
      return {};
    },
  };
  const none = {
    spawn: (args: readonly string[] | string) =>
      spawnResult(device, typeof args === "string" ? args : args.join(" ")),
  };
  const adb = {
    subprocess: { shellProtocol: shell, noneProtocol: none },
    sync: {
      readdir: async () => {
        throw new Error("plain sync must not be used once root mode is on");
      },
      read: () => {
        throw new Error("plain sync must not be used once root mode is on");
      },
      write: async () => {
        throw new Error("plain sync must not be used once root mode is on");
      },
    },
  };
  return adb as unknown as TestAdb;
}

/** The shape this test needs — deliberately narrower than the real
 *  `Adb`, so the assertions are not fighting the library's branded
 *  `bigint` sizes and its own stream classes. */
interface TestAdb {
  subprocess: {
    shellProtocol: {
      isSupported: boolean;
      spawn(args: readonly string[] | string): unknown;
      pty(options?: {
        command?: readonly string[] | string;
        terminalType?: string;
      }): Promise<unknown>;
    };
    noneProtocol: { spawn(args: readonly string[] | string): unknown };
  };
  sync: {
    readdir(
      path: string,
    ): Promise<{ name: string; mode: number; size: number; mtime: number; type: number }[]>;
    read(path: string): ReadableStream<Uint8Array>;
    write(options: { filename: string; file: unknown }): Promise<void>;
  };
}

/* ── assertions ─────────────────────────────────────────────────────── */

let failures = 0;

function check(name: string, condition: boolean, detail = "") {
  if (condition) {
    console.log(`  ok   ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function streamText(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return new TextDecoder().decode(concat(chunks));
}

async function main() {
  const device = new FakeDevice();
  const adb = makeFakeAdb(device);
  const original = { subprocess: adb.subprocess, sync: adb.sync };
  const handle = installRootTransport(
    adb as unknown as Parameters<typeof installRootTransport>[0],
  );

  console.log("\nreaddir — through su, one stat loop");
  const entries = await adb.sync.readdir("/sdcard");
  const listCommand = device.commands[device.commands.length - 1];
  check("wrapped in su -c", listCommand.startsWith("su -c '"), listCommand);
  check("uses stat with the documented format", listCommand.includes('stat -c "%f|%s|%Y|%n"'));
  check(
    "returns every entry",
    entries.length === 3,
    JSON.stringify(entries.map((e) => e.name)),
  );
  const files = entries.filter((e) => e.type === 8);
  check("regular files have type 8", files.length === 3);
  check(
    "a name with a space survives",
    entries.some((e) => e.name === "My Stuff.txt"),
    JSON.stringify(entries.map((e) => e.name)),
  );
  check(
    "a name containing | survives",
    entries.some((e) => e.name === "a|b.txt"),
    JSON.stringify(entries.map((e) => e.name)),
  );
  const note = entries.find((e) => e.name === "notes.md");
  check("size comes from stat", note?.size === 11, String(note?.size));
  check("mtime comes from stat", note?.mtime === 1700000001, String(note?.mtime));

  console.log("\nreaddir — a directory the shell cannot reach");
  let dirError = "";
  try {
    await adb.sync.readdir("/nope");
  } catch (e) {
    dirError = e instanceof Error ? e.message : String(e);
  }
  check("surfaces the device's message", dirError.includes("No such file or directory"), dirError);

  console.log("\nread — cat through su");
  const text = await streamText(adb.sync.read("/sdcard/notes.md"));
  check("content round-trips", text === "hello root\n", JSON.stringify(text));
  const readCommand = device.commands[device.commands.length - 1];
  check(
    "cat is wrapped, path quoted once more for the inner shell",
    readCommand.startsWith("su -c '") &&
      readCommand.includes("cat --") &&
      readCommand.includes("/sdcard/notes.md"),
    readCommand,
  );

  console.log("\nread — a missing file must fail, not read empty");
  let readError = "";
  try {
    await streamText(adb.sync.read("/sdcard/missing"));
  } catch (e) {
    readError = e instanceof Error ? e.message : String(e);
  }
  check("stream errors with the device's message", readError.includes("No such file"), readError);

  console.log("\nwrite — cat > through su");
  const payload = new TextEncoder().encode("written by the app");
  await adb.sync.write({
    filename: "/data/local/new.txt",
    file: new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(payload);
        controller.close();
      },
    }),
  });
  const writeCommand = device.commands[device.commands.length - 1];
  check("write is wrapped", writeCommand.includes("su -c"), writeCommand);
  check(
    "the file landed at the right path with the right bytes",
    new TextDecoder().decode(device.nodes.get("/data/local/new.txt")?.content) ===
      "written by the app",
    new TextDecoder().decode(device.nodes.get("/data/local/new.txt")?.content),
  );

  console.log("\nshell — every command, including the terminal");
  adb.subprocess.shellProtocol.spawn(["ls", "-l", "'/sdcard/My Stuff.txt'"]);
  const shellCommand = device.commands[device.commands.length - 1];
  check("spawn is wrapped", shellCommand.startsWith("su -c '"), shellCommand);
  check(
    "the inner quoting is preserved",
    shellCommand.includes("ls -l") && shellCommand.includes("My Stuff"),
    shellCommand,
  );
  await adb.subprocess.shellProtocol.pty!({
    command: ["sh", "-i"],
    terminalType: "xterm",
  });
  const ptyCommand = device.commands[device.commands.length - 1].replace(
    /^PTY /,
    "",
  );
  const inner = unquote(ptyCommand.replace(/^su -c /, ""));
  check(
    "the pty runs a root shell",
    ptyCommand.startsWith("su -c") && inner.includes("sh -i"),
    ptyCommand,
  );
  // Ctrl+C must not take the session down with it: the shell has to end up
  // in its own session, otherwise the tty's SIGINT lands on su and the pty
  // closes. See `terminalCommand` in root-mode.ts.
  check(
    "the shell is given its own session and the tty",
    inner.includes("setsid -cc sh -i") && inner.includes("setsid -c sh -i"),
    inner,
  );
  check(
    "the older toybox flag is tried too",
    inner.includes("setsid -t sh -i"),
    inner,
  );
  check(
    "and a plain shell is the fallback, not a dead terminal",
    inner.trim().endsWith("exec sh -i"),
    inner,
  );

  console.log("\nrestore");
  handle.restore();
  check("subprocess is back", adb.subprocess === original.subprocess);
  check("sync is back", adb.sync === original.sync);

  console.log(
    failures === 0
      ? "\nall root-mode checks passed\n"
      : `\n${failures} root-mode check(s) failed\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

void main();
