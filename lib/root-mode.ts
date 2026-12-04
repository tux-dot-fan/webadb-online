"use client";

/**
 * Root mode: route the whole session through `su`.
 *
 * ## Why not `adb root`
 *
 * `adb root` asks adbd to restart with root permissions, and the device
 * gates that on `ro.debuggable` — a production `user` build refuses, no
 * matter how rooted the phone is. On a Magisk/SuperSU device the root is
 * real but it lives in `su`, a different door: `su -c '<cmd>'` runs one
 * command as root while adbd itself stays `shell`.
 *
 * ## What this does
 *
 * Rather than teaching every panel about root, it swaps the two services
 * on the `Adb` instance:
 *
 *   • `adb.subprocess.{shellProtocol,noneProtocol}.spawn(args)` becomes
 *     `su -c '<args joined>'` — every shell command in the app, including
 *     the terminal's pty and everything built on `spawnText`.
 *   • `adb.sync.{readdir,read,write}` is replaced with an implementation
 *     that borrows the shell (`ls`/`stat`/`cat` under `su`), because the
 *     sync service is a separate adbd socket that does not inherit `su`.
 *
 * Because every panel holds the same `Adb` object, one swap is enough:
 * the file manager, the text editor, the monitor, logcat, the package
 * manager and the terminal all start going through root at once.
 *
 * ## What it costs
 *
 * Sync was a binary protocol over a pooled socket; this is one shell
 * command per call. Directory listings cost one round trip (the old way
 * cost one too), reads and writes stream through `cat`. It is slower per
 * call but it is the only way to reach `/data` on a production build.
 */

import { escapeArg, type Adb } from "@yume-chan/adb";

/** Which door the root actually came through. */
export type RootVia = "adbd" | "su";

export interface RootSyncEntry {
  name: string;
  mode: number;
  size: number;
  mtime: number;
  type: number;
}

/** The bits of the shell services this module needs. */
interface ShellProcess {
  stdin: WritableStream<Uint8Array>;
  stdout: ReadableStream<Uint8Array>;
  stderr: ReadableStream<Uint8Array>;
  exited: Promise<number>;
}

/**
 * `spawn` returns a promise of the process, and the promise also carries
 * `wait()` — which drains stdout/stderr and resolves with the exit code.
 * Both halves are needed: the await for `stdin`, the `wait` for the code.
 */
interface ShellSpawnResult extends Promise<ShellProcess> {
  wait(): {
    toString(): Promise<{ stdout: string; stderr: string; exitCode: number }>;
  };
}

interface ShellService {
  isSupported?: boolean;
  spawn(args: readonly string[] | string, signal?: AbortSignal): ShellSpawnResult;
  pty?(options?: {
    command?: readonly string[] | string;
    terminalType?: string;
  }): Promise<unknown>;
}

interface SyncWriteOptions {
  filename: string;
  file: unknown;
  mode?: number;
  mtime?: number;
}

/** `su -c '<command>'`, with the command quoted for the outer sh. */
export function suArgs(command: string): string[] {
  return ["su", "-c", escapeArg(command)];
}

function commandText(args: readonly string[] | string): string {
  return typeof args === "string" ? args : args.join(" ");
}

function decode(chunks: Uint8Array[]): string {
  if (!chunks.length) return "";
  const total = chunks.reduce((n, c) => n + c.byteLength, 0);
  const all = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(all).trim();
}

export interface RootTransport {
  /** Put the original services back. */
  restore(): void;
}

/**
 * Swap in the `su`-backed services. Returns a handle that can undo it.
 *
 * Must be called once per `Adb`; calling it twice would wrap the wrapper
 * and produce `su -c 'su -c …'`.
 */
export function installRootTransport(adb: Adb): RootTransport {
  const original = adb as unknown as {
    subprocess: { shellProtocol?: ShellService; noneProtocol: ShellService };
    sync: Record<string, unknown>;
  };

  const subprocess = original.subprocess;
  const sync = original.sync;
  const shell = subprocess.shellProtocol;
  const none = subprocess.noneProtocol;

  if (!shell?.isSupported && !none) {
    throw new Error("This device exposes no shell service to run su through");
  }

  /**
   * Give the interactive shell its own session with the pty as its
   * controlling terminal.
   *
   * `su -c 'sh -i'` leaves the shell as an ordinary child of `su`, so the
   * pty's *foreground process group* is su's. Ctrl+C makes the tty raise
   * SIGINT on that group; su has no handler, su dies, its side of the pty
   * closes, and the terminal reports a disconnect. Wrong twice over:
   * Ctrl+C should interrupt the command, not the session, and it never
   * reaches the shell at all.
   *
   * `setsid` (toybox, present on every Android since 9) puts the shell in
   * a new session and, with the tty flag, makes it the tty's foreground
   * group — so the keyboard signals land on the shell's own process
   * group, exactly as they do for a normal `adb shell`. Ctrl+C interrupts
   * the foreground job, Ctrl+Z suspends it, su waits untouched.
   *
   * The flag differs between toybox versions (`-t` on Android 9, `-c`
   * later, `-cc` where stealing the tty from su's session is needed), so
   * each form is tried with a no-op command first. If none of them work
   * the plain shell runs, which is the old behaviour — no worse than
   * before, and the user can still type `exit`.
   */
  function terminalCommand(inner: string): string {
    const ladder = ["-cc", "-c", "-t"];
    const tries = ladder
      .map(
        (flag) =>
          `if setsid ${flag} true 2>/dev/null; then exec setsid ${flag} ${inner}; fi`,
      )
      .join("; ");
    // Reaching here means no setsid form worked on this device. Say so:
    // Ctrl+C is then forwarded as a targeted signal instead (see
    // `interruptTerminal`), and that is worth one line rather than a
    // mystery later.
    return (
      `${tries}; ` +
      `printf '\\033[33m[webadb] setsid unavailable — Ctrl+C is sent as a signal\\033[0m\\r\\n'; ` +
      `exec ${inner}`
    );
  }

  /** Run one command as root and return its stdout, or throw its stderr. */
  async function run(command: string): Promise<string> {
    const service = shell?.isSupported ? shell : none;
    const result = await service.spawn(suArgs(command)).wait().toString();
    if (result.exitCode !== 0) {
      throw new Error(
        (result.stderr || result.stdout || `su: exit ${result.exitCode}`).trim(),
      );
    }
    return result.stdout;
  }

  const wrapShell = (service: ShellService): ShellService => ({
    isSupported: service.isSupported,
    spawn: (args, signal) => service.spawn(suArgs(commandText(args)), signal),
    pty: (options) =>
      // The interactive terminal is a pty; running `su -c sh` inside it
      // gives a root prompt that still has a real tty (Ctrl+C, vim…).
      service.pty!({
        ...options,
        command: suArgs(terminalCommand(commandText(options?.command ?? "sh"))),
      }),
  });

  const rootShell = shell?.isSupported
    ? wrapShell(shell)
    : {
        isSupported: false,
        spawn: (args: readonly string[] | string, signal?: AbortSignal) =>
          none.spawn(suArgs(commandText(args)), signal),
      };

  const rootNone: ShellService = {
    spawn: (args, signal) => none.spawn(suArgs(commandText(args)), signal),
  };

  /* ── sync, rebuilt on top of the shell ─────────────────────────────── */

  const rootSync = {
    /**
     * One `stat` per entry, from a single shell command.
     *
     * `%f` is the raw mode in hex — the same `mode` the sync protocol
     * returns, and `type` is `mode >> 12` exactly as the library derives
     * it. `%n` comes last and the line is split into four parts, so a
     * name containing `|` survives. A name containing a newline does not;
     * that is the one shape this cannot represent.
     */
    async readdir(path: string): Promise<RootSyncEntry[]> {
      const script =
        `cd ${escapeArg(path)} && ` +
        `for f in * .[!.]*; do ` +
        `if [ -e "$f" ] || [ -L "$f" ]; then ` +
        `stat -c "%f|%s|%Y|%n" "$f"; fi; done`;
      const stdout = await run(script);

      const entries: RootSyncEntry[] = [];
      for (const line of stdout.split("\n")) {
        if (!line) continue;
        const parts = line.split("|");
        if (parts.length < 4) continue;
        const mode = Number.parseInt(parts[0], 16);
        if (!Number.isFinite(mode)) continue;
        entries.push({
          name: parts.slice(3).join("|"),
          mode,
          size: Number(parts[1]) || 0,
          mtime: Number(parts[2]) || 0,
          type: mode >> 12,
        });
      }
      return entries;
    },

    /**
     * Stream a file through `cat`. The stream only closes once the exit
     * code is known, so "no such file" reaches the caller as an error
     * instead of as an empty file.
     */
    read(filename: string): ReadableStream<Uint8Array> {
      return new ReadableStream<Uint8Array>({
        async start(controller) {
          let proc: ShellProcess;
          try {
            const service = shell?.isSupported ? shell : none;
            proc = await service.spawn(suArgs(`cat -- ${escapeArg(filename)}`));
          } catch (e) {
            controller.error(e);
            return;
          }

          const stderrBits: Uint8Array[] = [];
          void proc.stderr.pipeTo(
            new WritableStream<Uint8Array>({
              write: (chunk) => {
                stderrBits.push(chunk);
              },
            }),
          );

          const reader = proc.stdout.getReader();
          try {
            for (;;) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value?.byteLength) controller.enqueue(value);
            }
            const code = await proc.exited;
            if (code !== 0) {
              controller.error(
                new Error(decode(stderrBits) || `cat: exit ${code}`),
              );
            } else {
              controller.close();
            }
          } catch (e) {
            controller.error(e);
          } finally {
            try {
              reader.releaseLock();
            } catch {
              // already released
            }
          }
        },
      });
    },

    /** Stream a file into `cat > path`. */
    async write(options: SyncWriteOptions): Promise<void> {
      const service = shell?.isSupported ? shell : none;
      const spawned = service.spawn(suArgs(`cat > ${escapeArg(options.filename)}`));
      const proc = await spawned;
      await (options.file as ReadableStream<Uint8Array>).pipeTo(proc.stdin);
      const result = await spawned.wait().toString();
      if (result.exitCode !== 0) {
        throw new Error(
          (result.stderr || result.stdout || `cat: exit ${result.exitCode}`).trim(),
        );
      }
      if (options.mode !== undefined) {
        await run(
          `chmod ${(options.mode & 0o7777).toString(8)} ${escapeArg(options.filename)}`,
        );
      }
      if (options.mtime !== undefined) {
        // `touch -d @<epoch>`; toybox and busybox both accept it.
        await run(
          `touch -d @${Math.floor(options.mtime)} ${escapeArg(options.filename)}`,
        );
      }
    },

    /* Not used by this app, but a caller that reaches for them gets the
       real service rather than `undefined`. */
    lstat: (path: string) =>
      (sync.lstat as (p: string) => unknown).call(sync, path),
    stat: (path: string) => (sync.stat as (p: string) => unknown).call(sync, path),
  };

  (adb as unknown as { subprocess: unknown }).subprocess = {
    adb,
    shellProtocol: rootShell,
    noneProtocol: rootNone,
  };
  (adb as unknown as { sync: unknown }).sync = rootSync;

  return {
    restore() {
      (adb as unknown as { subprocess: unknown }).subprocess = subprocess;
      (adb as unknown as { sync: unknown }).sync = sync;
    },
  };
}
