"use client";

/**
 * Interactive shell panel — a full xterm.js terminal wired up to an ADB
 * PTY session, plus a left-hand sidebar that exposes three "toolboxes":
 *
 *   1. Commands  — pre-baked shell one-liners the user clicks to inject
 *                  into the current PTY (e.g. `pm list packages -3`,
 *                  `dumpsys battery`, etc). Doesn't touch the device
 *                  filesystem; the bytes go straight through xterm.
 *
 *   2. Scripts   — user-uploaded .sh files. Stored on the device under
 *                  `/data/local/tmp/webadb/scripts/` so the +x bit
 *                  survives a chmod (no F2FS emulation weirdness like
 *                  on /sdcard). Right-click → run / rename / copy path
 *                  / download / delete / info.
 *
 *   3. Binaries  — arbitrary executables. Same UI as Scripts but stored
 *                  under `/data/local/tmp/webadb/bin/` and chmod +x'd
 *                  on upload. Convenient for testing a quick tool on a
 *                  device without copying it through the File Manager.
 *
 * The sidebar collapses so the terminal can fill the window when the
 * user just wants a plain shell.
 *
 * The panel exposes `runCommand(cmd)` and `focus()` via
 * `useImperativeHandle` — Workspace uses them when other apps request
 * "open Terminal Here" (e.g. File Manager → "Open shell in this dir").
 */

import {
  forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect,
  useRef, useState, type RefObject,
} from "react";
import { createPortal } from "react-dom";
import type { AdbSession } from "@/lib/adb-client";
import { getAdbClient, type AdbClient } from "@/lib/adb-client";
import { useRootMode } from "@/lib/use-root-mode";
import { SplitHandle, useSplitWidth } from "@/components/SplitHandle";
import { ContextMenu, type ContextMenuItem } from "@/components/ContextMenu";
import { ShellEditorDialog } from "@/components/ShellEditorDialog";
import { AiCommandDialog } from "@/components/AiCommandDialog";

interface AiCaptureState {
  command: string;
  chunks: string[];
  decoder: TextDecoder;
  onOutput: (output: string) => void;
  timer: number | null;
}

function cleanCapturedOutput(raw: string, command: string): string {
  let text = raw
    // OSC / CSI / other ANSI escape sequences
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, "")
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
    .replace(/\r/g, "");
  const firstLine = command.split("\n")[0].trim();
  if (firstLine) {
    const lines = text.split("\n");
    const index = lines.findIndex((line) => line.trim() === firstLine);
    if (index >= 0) lines.splice(index, 1);
    text = lines.join("\n");
  }
  return text.trim().slice(0, 4000);
}
import { BenchmarksSection } from "@/components/BenchmarksSection";
import {
  DEFAULT_COMMANDS, loadSavedCommands, newCommandId, saveSavedCommands,
  type SavedCommand,
} from "@/lib/shell-commands";
import { applyTheme, resolveTheme } from "@/lib/theme";
import {
  TERMINAL_SCHEMES,
  loadTerminalScheme,
  onTerminalSchemeChanged,
  resolveTerminalTheme,
  saveTerminalScheme,
  type TerminalSchemeId,
} from "@/lib/terminal-schemes";
import { LinuxFileType } from "@yume-chan/adb";
import { useI18n } from "@/lib/i18n/provider";
import { Trans } from "@/lib/i18n/trans";

// ── Public ref contract ────────────────────────────────────────────────────

export interface ShellPanelHandle {
  /** Write `cmd` to the current PTY followed by `\n`. No-op if not ready. */
  runCommand(cmd: string): void;
  /** Move keyboard focus to the terminal canvas. */
  focus(): void;
  /** Show or hide the terminal sidebar without losing the PTY. */
  toggleSidebar(): void;
  /** Open the terminal colour-scheme picker dialog. */
  openColorSchemePicker(): void;
  /** Open the natural-language AI command dialog. */
  openAiDialog(): void;
  /** Run a command in this shell and resolve with the captured output (Agent tool). */
  executeCommand(command: string): Promise<string>;
  /** Capture the current device screen as a PNG data URL (Agent tool). */
  captureScreenshot(): Promise<string>;
}

interface Props {
  session: AdbSession;
  /** Shell command to run immediately after the PTY starts (e.g. "cd /sdcard"). */
  initialCommand?: string;
  /** Embedded in the Agent app: no command sidebar. */
  hideSidebar?: boolean;
}

// ── xterm handle (kept opaque to the rest of the file) ─────────────────────

interface TermHandle {
  term: import("@xterm/xterm").Terminal;
  fit: import("@xterm/addon-fit").FitAddon;
  pty: {
    kill(): void;
    resize(r: number, c: number): Promise<void>;
  };
  writer: WritableStreamDefaultWriter<Uint8Array>;
  reader: ReadableStreamDefaultReader<Uint8Array>;
  cleanup: () => void;
}

// ── Sidebar state ──────────────────────────────────────────────────────────
//
// We keep all sidebar state as localStorage-backed settings (so the user's
// custom command list survives a refresh) but the file lists themselves
// are fetched live from the device each time the sidebar mounts.

/** Default terminal font size — also the "reset" target for the menu. */
const TERMINAL_BASE_FONT_SIZE = 14;

/** The app's current light/dark theme (used by the "default" palette). */
function pageTheme(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  return (document.documentElement.getAttribute("data-theme") as "light" | "dark") ?? "light";
}

/** Paint the terminal surface and the CSS variable xterm's layers read. */
function paintTerminalSurface(el: HTMLElement | null, background: string): void {
  if (!el) return;
  el.style.background = background;
  el.style.setProperty("--terminal-bg", background);
}

const SCRIPTS_DIR = "/data/local/tmp/webadb/scripts";
const BIN_DIR     = "/data/local/tmp/webadb/bin";

type Kind = "script" | "binary";

interface SidebarEntry {
  name: string;
  /** Absolute path on the device. */
  path: string;
  size: number;
  mtimeMs: number;
}

// ── Sidebar helpers ────────────────────────────────────────────────────────

/** Sanitize a user-provided filename for the scripts/ or bin/ dir. */
function sanitizeName(name: string, kind: Kind): string {
  const trimmed = name.trim().replace(/^\/+/, "");
  // Strip path separators entirely — we only allow a basename in our dirs.
  const base = trimmed.split(/[\\/]/).pop() ?? trimmed;
  // Allow only a conservative charset; collapse anything else to '_'.
  let cleaned = base.replace(/[^A-Za-z0-9._+-]/g, "_");
  if (!cleaned) cleaned = kind === "script" ? "script.sh" : "binary";
  if (kind === "script" && !/\.(sh|bash)$/i.test(cleaned)) cleaned += ".sh";
  return cleaned;
}

function fmtSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function fmtMtime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "—";
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ── Main panel ─────────────────────────────────────────────────────────────

export const ShellPanel = forwardRef<ShellPanelHandle, Props>(
  function ShellPanel({ session, initialCommand }, ref) {
    return (
      <PanelInner
        ref={ref}
        session={session}
        initialCommand={initialCommand}
      />
    );
  },
);

// Implementation detail: split out so we can keep `forwardRef`'s signature
// without polluting the render with extra wrappers.
const PanelInner = forwardRef<ShellPanelHandle, Props>(
  function PanelInner({ session, initialCommand, hideSidebar }, ref) {
  const { t } = useI18n();
    const containerRef = useRef<HTMLDivElement>(null);
    const handleRef = useRef<TermHandle | null>(null);
    const writerRef = useRef<WritableStreamDefaultWriter<Uint8Array> | null>(null);
    const aiCaptureRef = useRef<AiCaptureState | null>(null);
    const termRef = useRef<import("@xterm/xterm").Terminal | null>(null);

    // Bumping this key on the container <div> forces React to unmount +
    // remount, which in turn re-runs our setup effect and re-opens a
    // fresh PTY. Used by the Restart button and by device-switch.
    const [remountKey, setRemountKey] = useState(0);
    const [status, setStatus] = useState<"starting" | "running" | "stopped">("starting");
    const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
      if (typeof window === "undefined") return false;
      // v2 key: the old build wrote "1" automatically on first mount, so
      // reading the legacy key would keep the sidebar open for everyone.
      return localStorage.getItem("webadb.shell.sidebarOpen.v2") === "1";
    });

    useEffect(() => {
      try {
        localStorage.setItem("webadb.shell.sidebarOpen.v2", sidebarOpen ? "1" : "0");
      } catch { /* ignore */ }
    }, [sidebarOpen]);

    const serial = session.adb.serial;

    /**
     * Root mode is decided at the moment the PTY is opened: the shell
     * runs `su -c 'sh -i'` or plain `sh -i`. Switching it later leaves
     * the running shell on the old side of the line, so a change here
     * re-opens the PTY (a root shell cannot be turned into a non-root
     * one, or back).
     */
    const rootMode = useRootMode();

    // The command palette column can be dragged wider or narrower.
    const split = useSplitWidth({
      key: "terminal",
      initial: 280,
      min: 180,
      max: 560,
      // CSS may clamp the column on a narrow window — drag from the
      // width the column actually has, not the one we asked for.
      getBaseWidth: () => sidebarRef.current?.offsetWidth ?? 0,
    });
    const sidebarRef = useRef<HTMLElement>(null);

    // ── Terminal context menu ────────────────────────────────────────────
    //
    // The browser's own context menu is suppressed in desktop mode, so
    // the terminal has to provide the commands a user expects from a
    // right-click: copy the selection, paste into the shell, and the
    // window-level extras (font size, theme, restart).
    const [termMenu, setTermMenu] = useState<{ x: number; y: number } | null>(null);
    const [schemePickerOpen, setSchemePickerOpen] = useState(false);
    const [aiOpen, setAiOpen] = useState(false);
    const [fontSize, setFontSize] = useState(TERMINAL_BASE_FONT_SIZE);
    const [colorScheme, setColorScheme] = useState<TerminalSchemeId>(() =>
      loadTerminalScheme(),
    );

    // The size / scheme the terminal should be created with. The setup
    // effect runs asynchronously, so it cannot read the state directly —
    // refs carry the current values across the await.
    const fontSizeRef = useRef(fontSize);
    fontSizeRef.current = fontSize;
    const colorSchemeRef = useRef(colorScheme);
    colorSchemeRef.current = colorScheme;

    // Scheme is a shared preference: another terminal window changing it
    // dispatches this event so every open shell recolours together.
    useEffect(
      () => onTerminalSchemeChanged(() => setColorScheme(loadTerminalScheme())),
      [],
    );

    const applyColorScheme = useCallback((id: TerminalSchemeId) => {
      setColorScheme(id);
      saveTerminalScheme(id);
    }, []);

    useEffect(() => {
      if (!schemePickerOpen) return;
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          setSchemePickerOpen(false);
        }
      };
      document.addEventListener("keydown", onKey, true);
      return () => document.removeEventListener("keydown", onKey, true);
    }, [schemePickerOpen]);

    // Applying a font size to the live terminal needs the handle, which
    // only exists after the PTY has been opened — so re-apply whenever
    // the size changes and whenever a new terminal comes up.
    useEffect(() => {
      const term = termRef.current;
      if (!term) return;
      term.options.fontSize = fontSize;
      try {
        handleRef.current?.fit.fit();
      } catch {
        // The addon may not be ready yet — the next resize fixes it.
      }
    }, [fontSize, remountKey]);

    // Recolour the live terminal when the palette changes. The setup
    // effect reads the ref, so this effect only has to handle the case
    // where the terminal already exists.
    useEffect(() => {
      const term = termRef.current;
      if (!term) return;
      const next = resolveTerminalTheme(colorScheme, pageTheme());
      term.options.theme = next.theme;
      paintTerminalSurface(containerRef.current, next.background);
    }, [colorScheme, remountKey]);

    // ── Imperative handle ────────────────────────────────────────────────
    //
    // `runCommand` is used by the sidebar's "Commands" section and by
    // File Manager's "Open Terminal Here" path. We tolerate being called
    // before the PTY is up — the command is dropped on the floor in that
    // case rather than queued (the PTY starts with `sh -i` so any prior
    // queued input would be processed in the wrong order anyway).
    //
    // `focus` puts the keyboard cursor inside the xterm canvas so the
    // user can immediately type — useful after clicking a sidebar entry.

    useImperativeHandle(ref, () => ({
      runCommand(cmd: string) {
        const writer = writerRef.current;
        if (!writer) return;
        // \r\n ensures the device's line discipline sees a real newline
        // even when the PTY was last in raw mode (Ctrl-C etc).
        writer.write(new TextEncoder().encode(cmd + "\r\n")).catch(() => {});
      },
      focus() {
        const term = termRef.current;
        if (!term) return;
        term.focus();
      },
      toggleSidebar() {
        setSidebarOpen((open) => !open);
      },
      openColorSchemePicker() {
        setSchemePickerOpen(true);
      },
      openAiDialog() {
        setAiOpen(true);
      },
      executeCommand(command: string) {
        return new Promise<string>((resolve) => {
          const writer = writerRef.current;
          if (!writer) {
            resolve("Error: the terminal is not running.");
            return;
          }
          const prev = aiCaptureRef.current;
          if (prev?.timer != null) window.clearTimeout(prev.timer);
          aiCaptureRef.current = {
            command,
            chunks: [],
            decoder: new TextDecoder(),
            onOutput: resolve,
            timer: null,
          };
          const text = command.replace(/\r?\n/g, "\r") + "\r";
          writer.write(new TextEncoder().encode(text)).catch((e) => {
            const capture = aiCaptureRef.current;
            if (capture?.timer != null) window.clearTimeout(capture.timer);
            aiCaptureRef.current = null;
            resolve(`Error: could not write to the terminal: ${e instanceof Error ? e.message : String(e)}`);
          });
          termRef.current?.focus();
        });
      },
      async captureScreenshot() {
        const bytes = await getAdbClient().captureScreenshot();
        let binary = "";
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
          binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
        }
        return `data:image/png;base64,${btoa(binary)}`;
      },
    }), []);

    const finishAiCapture = () => {
      const capture = aiCaptureRef.current;
      if (!capture) return;
      aiCaptureRef.current = null;
      if (capture.timer !== null) window.clearTimeout(capture.timer);
      const output = cleanCapturedOutput(
        capture.chunks.join("") + capture.decoder.decode(),
        capture.command,
      );
      capture.onOutput(output);
    };

    const appendAiCapture = (value: Uint8Array) => {
      const capture = aiCaptureRef.current;
      if (!capture) return;
      capture.chunks.push(capture.decoder.decode(value, { stream: true }));
      if (capture.timer !== null) window.clearTimeout(capture.timer);
      capture.timer = window.setTimeout(finishAiCapture, 1600);
    };

    useEffect(() => {
      if (!containerRef.current) return;
      let cancelled = false;
      let handle: TermHandle | null = null;

      async function setup() {
        // Dynamic imports — xterm.js and addon-fit both touch `window` at
        // import time, so a static import would break SSR. The bundler
        // puts them in their own chunk, fetched on first panel mount.
        const [{ Terminal }, { FitAddon }] = await Promise.all([
          import("@xterm/xterm"),
          import("@xterm/addon-fit"),
        ]);

        const initialTheme = resolveTerminalTheme(
          colorSchemeRef.current,
          pageTheme(),
        );

        const term = new Terminal({
          fontSize: fontSizeRef.current,
          // xterm's DOM renderer puts `overflow: hidden` on each row at
          // exactly one cell tall. A monospace underscore sits at the
          // bottom of the descender and gets clipped away, looking like
          // a space (filenames lose their underscores). A little extra
          // leading gives the glyph room without changing the pitch.
          lineHeight: 1.2,
          fontFamily: '"JetBrains Mono", "Cascadia Code", "Fira Code", ui-monospace, monospace',
          fontWeight: "400",
          fontWeightBold: "700",
          cursorBlink: true,
          cursorStyle: "block",
          theme: initialTheme.theme,
          scrollback: 10_000,
          allowTransparency: false,
          convertEol: true,
        });

        paintTerminalSurface(containerRef.current, initialTheme.background);

        const themeObserver = new MutationObserver(() => {
          const next = resolveTerminalTheme(
            colorSchemeRef.current,
            pageTheme(),
          );
          term.options.theme = next.theme;
          paintTerminalSurface(containerRef.current, next.background);
        });
        themeObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-theme"],
        });
        const fit = new FitAddon();
        term.loadAddon(fit);
        term.open(containerRef.current!);
        fit.fit();
        termRef.current = term;

        let pty: Awaited<ReturnType<AdbClient["startShellPty"]>>;
        try {
          pty = await getAdbClient().startShellPty(["sh", "-i"]);
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          term.writeln(`\r\n\x1b[31mfailed to start shell: ${msg}\x1b[0m`);
          setStatus("stopped");
          return;
        }

        if (cancelled) {
          pty.kill();
          return;
        }

        if (rootMode.active) {
          term.writeln(
            "\x1b[33m[webadb] root mode — entering su\x1b[0m",
          );
        }

        // Device → terminal pump.
        const reader = pty.output.getReader();
        const pump = (async () => {
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) {
                term.write(value);
                appendAiCapture(value);
              }
            }
          } catch {
            // Stream errored (typically because the device disconnected).
          }
        })();

        // Terminal → device pump. Reuse one writer across all onData
        // events (creating a fresh writer per keystroke would add latency).
        const writer = pty.input.getWriter();
        writerRef.current = writer;

        /*
         * Root mode is `su`, typed into an ordinary shell — the same thing
         * the user would do by hand, and the same thing that works in
         * `adb shell`.
         *
         * The alternative, wrapping the pty's command in `su -c 'sh -i'`,
         * puts su between adbd and the shell and breaks every keyboard
         * signal that belongs to the terminal (Ctrl+C closed the whole
         * session). Typed here, su is just a foreground job of a normal
         * shell: it can die, and the session does not go with it.
         */
        const enc = new TextEncoder();
        if (rootMode.active) {
          setTimeout(() => {
            writer.write(enc.encode("su\n")).catch(() => {});
          }, 120);
        }
        if (initialCommand) {
          setTimeout(
            () => {
              const cmd = initialCommand + "\n";
              writer.write(enc.encode(cmd)).catch(() => {});
            },
            // Let `su` land (and the permission prompt be answered) first.
            rootMode.active ? 1200 : 120,
          );
        }
        const dataDisp = term.onData((data) => {
          writer.write(new TextEncoder().encode(data)).catch(() => {});
        });

        const ro = new ResizeObserver(() => {
          try {
            fit.fit();
            pty.resize(term.rows, term.cols).catch(() => {});
          } catch {
            // term disposed mid-resize — safe to ignore.
          }
        });
        ro.observe(containerRef.current!);

        const cleanup = () => {
          const capture = aiCaptureRef.current;
          if (capture?.timer != null) window.clearTimeout(capture.timer);
          aiCaptureRef.current = null;
          ro.disconnect();
          themeObserver.disconnect();
          dataDisp.dispose();
          try { pty.kill(); } catch { /* already dead */ }
          writer.releaseLock();
          reader.cancel().catch(() => {});
          term.dispose();
          termRef.current = null;
          writerRef.current = null;
        };
        handle = { term, fit, pty, writer, reader, cleanup };
        handleRef.current = handle;
        setStatus("running");

        pump.finally(() => {
          if (!cancelled) {
            term.writeln("\r\n\x1b[31m[connection closed]\x1b[0m");
            setStatus("stopped");
          }
        });
      }

      void setup();
      return () => {
        cancelled = true;
        handle?.cleanup();
        handleRef.current = null;
      };
    }, [serial, remountKey, rootMode.active]);

    /**
     * Build the terminal's right-click menu.
     *
     * The clipboard is the system clipboard, not a private buffer: the
     * point of "Copy" here is to get text out of the device shell and
     * into the user's real clipboard.
     */
    function buildTerminalMenu(): ContextMenuItem[] {
      const term = termRef.current;
      const hasSelection = !!term?.hasSelection();

      async function copySelection() {
        const text = term?.getSelection() ?? "";
        if (!text) return;
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // Clipboard permission denied — fall back to a selectable
          // prompt so the text is not lost.
          window.prompt("Copy from terminal:", text);
        }
      }

      async function pasteClipboard() {
        try {
          const text = await navigator.clipboard.readText();
          if (!text) return;
          term?.paste(text);
          term?.focus();
        } catch {
          // readText needs a permission prompt in some browsers; if the
          // user declined there is nothing sensible to paste.
        }
      }

      const currentTheme = resolveTheme();

      return [
        {
          icon: "📋",
          label: "Copy",
          hint: hasSelection ? undefined : "No selection",
          disabled: !hasSelection,
          onSelect: () => void copySelection(),
        },
        {
          icon: "📥",
          label: "Paste",
          onSelect: () => void pasteClipboard(),
        },
        {
          icon: "✨",
          label: t("Ask AI…"),
          hint: "⌘/Ctrl+Shift+K",
          onSelect: () => setAiOpen(true),
        },
        {
          icon: "⨯",
          label: "Select All",
          onSelect: () => {
            term?.selectAll();
            term?.focus();
          },
        },
        {
          icon: "🧹",
          label: "Clear Screen",
          onSelect: () => {
            term?.clear();
            term?.focus();
          },
        },
        { separator: true },
        {
          icon: "A+",
          label: "Increase Font Size",
          disabled: fontSize >= 28,
          onSelect: () => setFontSize((s) => Math.min(28, s + 1)),
        },
        {
          icon: "A−",
          label: "Decrease Font Size",
          disabled: fontSize <= 9,
          onSelect: () => setFontSize((s) => Math.max(9, s - 1)),
        },
        {
          icon: "↺",
          label: "Reset Font Size",
          disabled: fontSize === TERMINAL_BASE_FONT_SIZE,
          onSelect: () => setFontSize(TERMINAL_BASE_FONT_SIZE),
        },
        { separator: true },
        {
          icon: "☀️",
          label: "Light Theme",
          checked: currentTheme === "light",
          onSelect: () => applyTheme("light"),
        },
        {
          icon: "🌙",
          label: "Dark Theme",
          checked: currentTheme === "dark",
          onSelect: () => applyTheme("dark"),
        },
        { separator: true },
        {
          icon: sidebarOpen ? "◧" : "◨",
          label: sidebarOpen ? t("Hide sidebar") : t("Show sidebar"),
          onSelect: () => setSidebarOpen((open) => !open),
        },
        { separator: true },
        {
          icon: "⟳",
          label: "Restart Shell",
          danger: true,
          onSelect: () => setRemountKey((k) => k + 1),
        },
      ];
    }

    function openTerminalMenu(e: React.MouseEvent) {
      e.preventDefault();
      e.stopPropagation();
      setTermMenu({ x: e.clientX, y: e.clientY });
    }

    return (
      <section
        className="panel shell-panel"
        onKeyDown={(e) => {
          if (
            (e.metaKey || e.ctrlKey) &&
            e.shiftKey &&
            e.key.toLowerCase() === "k"
          ) {
            e.preventDefault();
            setAiOpen(true);
          }
        }}
      >
        {/*
          We intentionally do NOT render the previous shell-panel-head
          (StatusBadge + « Hide / » Sidebar toggle). The connection
          status is now surfaced in the global topbar / Settings →
          Device, and the sidebar can be toggled from the dock's
          context menu or via the file manager's "Terminal here"
          action. Removing this row gives the panel a cleaner
          macOS-style top edge — window content flows directly from
          the titlebar down.
        */}
        <div
          className={`shell-panel-body${sidebarOpen && !hideSidebar ? "" : " sidebar-closed"}`}
          style={sidebarOpen && !hideSidebar ? ({ "--shell-split-w": `${split.width}px` } as React.CSSProperties) : undefined}
        >
          {sidebarOpen && !hideSidebar && (
            <TerminalSidebar
              sidebarRef={sidebarRef}
              session={session}
              onRunCommand={(cmd) => {
                const w = writerRef.current;
                if (!w) return;
                w.write(new TextEncoder().encode(cmd + "\r\n")).catch(() => {});
                termRef.current?.focus();
              }}
              onClose={() => setSidebarOpen(false)}
            />
          )}
          <div
            key={remountKey}
            ref={containerRef}
            className="xterm-container panel-fill"
            onContextMenu={openTerminalMenu}
          />
          {sidebarOpen && !hideSidebar && (
            <SplitHandle
              anchorRef={sidebarRef}
              onDragStart={split.onDragStart}
              onDrag={split.onDrag}
          onNudge={split.onNudge}
              onDragEnd={split.onDragEnd}
              onReset={split.onReset}
              label={t("Resize the terminal sidebar")}
            />
          )}
        </div>

        {termMenu && (
          <ContextMenu
            x={termMenu.x}
            y={termMenu.y}
            items={buildTerminalMenu()}
            onClose={() => setTermMenu(null)}
          />
        )}

        {schemePickerOpen && typeof document !== "undefined" && createPortal(
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={t("Color Scheme")}
            onClick={(e) => {
              if (e.target === e.currentTarget) setSchemePickerOpen(false);
            }}
          >
            <div className="modal-window scheme-picker-window" onClick={(e) => e.stopPropagation()}>
              <div className="modal-titlebar">
                <span className="modal-title-icon" aria-hidden="true">🎨</span>
                <span className="modal-title">{t("Color Scheme")}</span>
                <button
                  type="button"
                  className="window-ctrl window-ctrl-close modal-close"
                  onClick={() => setSchemePickerOpen(false)}
                  aria-label={t("Close")}
                />
              </div>
              <div className="scheme-picker-body">
                {TERMINAL_SCHEMES.map((scheme) => {
                  const active = colorScheme === scheme.id;
                  return (
                    <button
                      key={scheme.id}
                      type="button"
                      className={"scheme-option" + (active ? " active" : "")}
                      aria-pressed={active}
                      onClick={() => {
                        applyColorScheme(scheme.id);
                        setSchemePickerOpen(false);
                      }}
                    >
                      <span
                        className="scheme-preview"
                        style={{
                          background: scheme.background ?? "var(--bg)",
                          color: scheme.theme?.foreground ?? "var(--text)",
                        }}
                      >
                        <span className="scheme-preview-glyph">&gt;_</span>
                        {scheme.theme && (
                          <span className="scheme-dots" aria-hidden="true">
                            {(["red", "green", "yellow", "blue", "magenta", "cyan"] as const).map((key) => (
                              <i key={key} style={{ background: scheme.theme?.[key] }} />
                            ))}
                          </span>
                        )}
                      </span>
                      <span className="scheme-option-name">
                        {scheme.id === "default" ? t("Default") : scheme.label}
                      </span>
                      {active && <span className="scheme-option-check" aria-hidden="true">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body,
        )}
        {aiOpen && (
          <AiCommandDialog
            onClose={() => setAiOpen(false)}
            onRun={(cmd, onOutput) => {
              const writer = writerRef.current;
              if (onOutput) {
                const prev = aiCaptureRef.current;
                if (prev?.timer != null) window.clearTimeout(prev.timer);
                aiCaptureRef.current = {
                  command: cmd,
                  chunks: [],
                  decoder: new TextDecoder(),
                  onOutput,
                  timer: null,
                };
              }
              if (writer) {
                const text = cmd.replace(/\r?\n/g, "\r") + "\r";
                writer.write(new TextEncoder().encode(text)).catch(() => {});
              }
              termRef.current?.focus();
            }}
          />
        )}
      </section>
    );
  },
);

// ── Sidebar ────────────────────────────────────────────────────────────────

interface SidebarProps {
  session: AdbSession;
  onRunCommand(cmd: string): void;
  onClose(): void;
  /** The sidebar element, so the divider can track its real edge. */
  sidebarRef: RefObject<HTMLElement | null>;
}

function TerminalSidebar({ session, onRunCommand, onClose, sidebarRef }: SidebarProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Kind | "commands">("commands");
  const adb = getAdbClient();

  return (
    <aside className="shell-sidebar" ref={sidebarRef}>
      <nav className="shell-sidebar-tabs" role="tablist">
        <TabBtn active={tab === "commands"} onClick={() => setTab("commands")}>{t("⚡ Commands")}</TabBtn>
        <TabBtn active={tab === "script"}  onClick={() => setTab("script")}>{t("📜 Scripts")}</TabBtn>
        <TabBtn active={tab === "binary"}  onClick={() => setTab("binary")}>{t("⚙ Binaries")}</TabBtn>
        <button
          type="button"
          className="shell-sidebar-collapse"
          onClick={onClose}
          title={t("Hide sidebar")}
          aria-label={t("Hide sidebar")}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
            <path d="M9 4v16M16 9.5 12.5 12l3.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </nav>
      <div className="shell-sidebar-body">
        {tab === "commands" && <CommandsTab onRunCommand={onRunCommand} />}
        {tab === "script" && <FilesTab session={session} adb={adb} kind="script" onRunCommand={onRunCommand} />}
        {tab === "binary" && <FilesTab session={session} adb={adb} kind="binary" onRunCommand={onRunCommand} />}
      </div>
    </aside>
  );
}

function TabBtn(
  { active, onClick, children }:
  { active: boolean; onClick: () => void; children: React.ReactNode },
) {
  return (
    <button
      role="tab"
      aria-selected={active}
      className={`shell-sidebar-tab${active ? " active" : ""}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

// ── Commands tab ───────────────────────────────────────────────────────────

function CommandsTab({ onRunCommand }: { onRunCommand: (cmd: string) => void }) {
  const { t } = useI18n();
  const [list, setList] = useState<SavedCommand[]>(() => loadSavedCommands());
  /**
   * The palette editor. While it is open we keep a working copy of the
   * whole list so the picker column and the text area stay in sync; the
   * copy is written back to localStorage only when the user hits Save.
   */
  const [palette, setPalette] = useState<SavedCommand[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [paletteError, setPaletteError] = useState<string | null>(null);
  /**
   * The command whose text is currently shown in the hover bubble.
   * The list itself stays one line per entry — the command is only
   * revealed when the pointer rests on it.
   */
  const [tip, setTip] = useState<{ text: string; rect: DOMRect } | null>(null);
  const tipTimer = useRef<number | null>(null);

  // A pending hover bubble must not survive an unmount.
  useEffect(
    () => () => {
      if (tipTimer.current) window.clearTimeout(tipTimer.current);
    },
    [],
  );

  function persist(next: SavedCommand[]) {
    setList(next);
    saveSavedCommands(next);
  }

  /**
   * Open the editor, optionally with a given entry already selected.
   *
   * Everything about the palette — adding, renaming, editing, deleting,
   * restoring the defaults — happens in that one dialog. The sidebar
   * itself is a plain list you click to run.
   */
  function openEditor(id?: string) {
    const copy = list.map((c) => ({ ...c }));
    setPalette(copy);
    setSelectedId(id ?? copy[0]?.id ?? null);
    setPaletteError(null);
  }

  /**
   * Replace the working copy with the built-in defaults. The change is
   * only written to localStorage when the user hits Save, so it can
   * still be cancelled.
   */
  function restoreDefaults() {
    if (!confirm(t("Reset the commands list to defaults?"))) return;
    const copy = DEFAULT_COMMANDS.map((c) => ({ ...c }));
    setPalette(copy);
    setSelectedId(copy[0]?.id ?? null);
    setPaletteError(null);
  }

  /** Patch the entry that is currently open in the editor. */
  function patchSelected(patch: Partial<SavedCommand>) {
    setPalette((prev) =>
      prev
        ? prev.map((c) => (c.id === selectedId ? { ...c, ...patch } : c))
        : prev,
    );
    // Typing is the fix for a "no command text" complaint — clear it.
    if (patch.command !== undefined) setPaletteError(null);
  }

  function savePalette() {
    if (!palette) return;
    const cleaned = palette.map((c) => ({
      ...c,
      label: c.label.trim(),
      command: c.command.trim(),
    }));
    // An entry with no command can't be run, so refuse the save rather
    // than silently dropping it — the user may just have cleared the
    // text by accident and would lose the entry without a trace.
    const empty = cleaned.find((c) => !c.command);
    if (empty) {
      setPaletteError(
        t('"{0}" has no command text — give it one or delete it.', {
          0: empty.label || t("Untitled"),
        }),
      );
      return;
    }
    // A label is only cosmetic, so fall back to the command's first line.
    persist(
      cleaned.map((c) => ({
        ...c,
        label: c.label || c.command.split("\n")[0].slice(0, 40),
      })),
    );
    setPaletteError(null);
    setPalette(null);
  }

  function deleteSelected() {
    if (!palette || !selectedId) return;
    const entry = palette.find((c) => c.id === selectedId);
    if (!entry) return;
    if (!confirm(t("Remove \"{0}\" from the command list?", { 0: entry.label }))) return;
    const next = palette.filter((c) => c.id !== selectedId);
    setPalette(next);
    setSelectedId(next[0]?.id ?? null);
    setPaletteError(null);
  }

  /** Reveal the command text of an entry, a beat after the pointer lands. */
  function showTip(
    e: { currentTarget: HTMLButtonElement },
    command: string,
  ) {
    if (tipTimer.current) window.clearTimeout(tipTimer.current);
    const rect = e.currentTarget.getBoundingClientRect();
    tipTimer.current = window.setTimeout(() => {
      setTip({ text: command, rect });
    }, 220);
  }

  function hideTip() {
    if (tipTimer.current) window.clearTimeout(tipTimer.current);
    tipTimer.current = null;
    setTip(null);
  }

  const selected = palette?.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="shell-cmds">
      <p className="shell-sidebar-hint">
        <Trans id="Click a command to inject it into the current PTY. Hover an entry to see the command it runs, or use {0} to manage the list." values={{ 0: <strong>{t("Manage quick commands")}</strong> }} /></p>
      <ul className="shell-cmd-list">
        {list.map((c) => (
          <li key={c.id} className="shell-cmd-item">
            <button
              className="shell-cmd-run"
              aria-label={`${c.label}: ${c.command}`}
              onClick={() => onRunCommand(c.command)}
              onMouseEnter={(e) => showTip(e, c.command)}
              onMouseLeave={hideTip}
              onFocus={(e) => showTip(e, c.command)}
              onBlur={hideTip}
            >
              <span className="shell-cmd-label">{c.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="shell-cmd-actions">
        <button
          className="ghost shell-cmd-manage"
          onClick={() => openEditor()}
        >
          {t("Manage quick commands")}</button>
      </div>
      {tip && <CommandTip text={tip.text} anchor={tip.rect} />}

      {palette && (
        <ShellEditorDialog
          title={t("Command palette")}
          icon="⌨"
          items={palette.map((c) => ({
            id: c.id,
            label: c.label,
            sub: c.command,
          }))}
          activeId={selectedId}
          onPick={setSelectedId}
          onNew={() => {
            const entry: SavedCommand = {
              id: newCommandId(),
              label: t("New command"),
              command: "",
            };
            setPalette((prev) => (prev ? [...prev, entry] : prev));
            setSelectedId(entry.id);
            setPaletteError(null);
          }}
          newLabel={t("＋ New command")}
          labelValue={selected?.label ?? ""}
          onLabelChange={(v) => patchSelected({ label: v })}
          value={selected?.command ?? ""}
          onChange={(v) => patchSelected({ command: v })}
          onSave={savePalette}
          onDelete={selected ? deleteSelected : undefined}
          onRestoreDefaults={restoreDefaults}
          onClose={() => {
            setPalette(null);
            setPaletteError(null);
          }}
          error={paletteError}
          note={
            selected ? (
              <>
                {t("{0} line{1?} · {2} chars", { 0: selected.command.split("\n").length, 1: selected.command.split("\n").length === 1 ? "" : "s", 2: selected.command.length })}</>
            ) : null
          }
        />
      )}
    </div>
  );
}

/**
 * The bubble that shows what a quick command actually runs.
 *
 * It is portalled to <body>: the desktop windows are transformed
 * (translate + scale), so a `position: fixed` child of a transformed
 * element is positioned against that element instead of the viewport —
 * the bubble would drift away from the entry it belongs to.
 */
function CommandTip({ text, anchor }: { text: string; anchor: DOMRect }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Beside the entry, or over it when the sidebar hugs the edge.
    let left = anchor.right + 10;
    if (left + r.width > window.innerWidth - 8) {
      left = Math.max(8, anchor.left - r.width - 10);
    }
    let top = anchor.top + anchor.height / 2 - r.height / 2;
    top = Math.max(8, Math.min(top, window.innerHeight - r.height - 8));
    setPos((prev) =>
      prev && prev.left === left && prev.top === top ? prev : { left, top },
    );
  }, [anchor, text]);

  return createPortal(
    <div
      ref={ref}
      className="shell-cmd-tip"
      role="tooltip"
      style={{ position: "fixed", left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}
    >
      {text}
    </div>,
    document.body,
  );
}

interface FilesTabProps {
  session: AdbSession;
  adb: AdbClient;
  kind: Kind;
  onRunCommand: (cmd: string) => void;
}

function FilesTab({ session, adb, kind, onRunCommand }: FilesTabProps) {
  const { t } = useI18n();
  const dir = kind === "script" ? SCRIPTS_DIR : BIN_DIR;
  const [entries, setEntries] = useState<SidebarEntry[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  /**
   * The script currently open in the editor dialog. `content` is the
   * working copy, `saved` is what is currently on the device.
   */
  const [editFile, setEditFile] = useState<{
    entry: SidebarEntry;
    content: string;
    saved: string;
  } | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await adb.shellMkdirP(dir);
      const raw = await session.adb.sync.readdir(dir);
      const list: SidebarEntry[] = raw
        .filter((e) => e.type === LinuxFileType.File)
        .map((e) => ({
          name: e.name,
          path: `${dir}/${e.name}`,
          size: typeof e.size === "number" ? e.size : 0,
          mtimeMs: typeof e.mtime === "number" ? e.mtime * 1000 : 0,
        }))
        // Newest first — easier to find what you just uploaded.
        .sort((a, b) => b.mtimeMs - a.mtimeMs);
      setEntries(list);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(t("Failed to list {0}: {1}", { 0: dir, 1: msg }));
      setEntries([]);
    } finally {
      setBusy(false);
    }
  }, [adb, session, dir]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError(null);
    setStatus(t("Pushing {0} file{1?}…", { 0: files.length, 1: files.length === 1 ? "" : "s" }));
    try {
      await adb.shellMkdirP(dir);
      let count = 0;
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const safe = sanitizeName(f.name, kind);
        const remote = `${dir}/${safe}`;
        // Streamed in slices — the file is never held in memory, so its
        // size does not matter.
        const written = await adb.pushFile(remote, f, {
          onProgress: (sent, total) =>
            setStatus(
              t("Pushing {0} — {1}%", { 0: safe, 1: Math.round((sent / total) * 100) }),
            ),
        });
        if (kind === "binary" || /\.sh$|\.bash$/i.test(safe)) {
          await adb.shellChmod(remote, "0755");
        }
        count += 1;
        setStatus(t("Uploaded {0}/{1}: {2} ({3} B)", { 0: count, 1: files.length, 2: safe, 3: written }));
      }
      setStatus(t("✓ {0} file{1?} uploaded", { 0: count, 1: count === 1 ? "" : "s" }));
      await reload();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(t("Upload failed: {0}", { 0: msg }));
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setTimeout(() => setStatus(null), 3000);
    }
  }

  /**
   * Pull a script off the device and open it in the editor dialog.
   * Only text scripts are editable — binaries are left alone.
   */
  async function editEntry(e: SidebarEntry) {
    if (kind === "binary") {
      setError(t("Binaries cannot be edited as text."));
      return;
    }
    setEditBusy(true);
    setEditError(null);
    try {
      // An empty script is legitimate (a placeholder the user is about
      // to fill in), so don't let pullBytes reject it.
      const bytes = await adb.pullBytes(e.path, { allowEmpty: true });
      const content = new TextDecoder().decode(bytes);
      setEditFile({ entry: e, content, saved: content });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setEditError(`Could not read ${e.name}: ${msg}`);
    } finally {
      setEditBusy(false);
    }
  }

  /** Write the edited script back to the device. */
  async function saveEditFile() {
    if (!editFile) return;
    setEditBusy(true);
    setEditError(null);
    try {
      const bytes = new TextEncoder().encode(editFile.content);
      await adb.pushBytes(editFile.entry.path, bytes);
      // Rewriting a file resets its mode on some devices — restore the
      // executable bit for scripts.
      await adb.shellChmod(editFile.entry.path, "0755");
      setStatus(t("Saved {0}", { 0: editFile.entry.name }));
      setTimeout(() => setStatus(null), 2500);
      setEditFile(null);
      await reload();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setEditError(t("Save failed: {0}", { 0: msg }));
    } finally {
      setEditBusy(false);
    }
  }

  function runEntry(e: SidebarEntry) {
    if (kind === "script") {
      // `sh <path>` runs the script with the system shell (not `sh -i`,
      // because the script shouldn't share the PTY's line discipline).
      onRunCommand(`sh '${e.path}'`);
    } else {
      onRunCommand(`'${e.path}'`);
    }
  }

  async function renameEntry(e: SidebarEntry) {
    const next = window.prompt(`Rename ${e.name} to:`, e.name);
    if (!next || next === e.name) return;
    const safe = sanitizeName(next, kind);
    if (safe === e.name) return;
    const newPath = `${dir}/${safe}`;
    try {
      setBusy(true);
      await adb.shellMkdirP(dir);
      // `mv` overwrites nothing — refuse if target exists so we don't
      // silently clobber a user's other file.
      const exists = await adb.shellExists(newPath);
      if (exists) {
        setError(t("Refusing to overwrite existing file: {0}", { 0: safe }));
        return;
      }
      const out = await session.adb.subprocess.shellProtocol?.isSupported
        ? await (async () => {
            // shellProtocol was checked truthy above; TS doesn't narrow
            // through the conditional expression, so we re-bind it here.
            const shell = session.adb.subprocess.shellProtocol!;
            const proc = shell.spawn(["mv", e.path, newPath]);
            const r = await proc.wait();
            return r.exitCode;
          })()
        : null;
      if (out !== null && out !== 0) {
        setError(t("mv failed (exit {0})", { 0: out }));
        return;
      }
      await reload();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(t("Rename failed: {0}", { 0: msg }));
    } finally {
      setBusy(false);
    }
  }

  async function copyPath(e: SidebarEntry) {
    try {
      await navigator.clipboard.writeText(e.path);
      setStatus(t("Copied: {0}", { 0: e.path }));
      setTimeout(() => setStatus(null), 1500);
    } catch {
      // Fallback for browsers without async clipboard permission.
      window.prompt(t("Copy path:"), e.path);
    }
  }

  async function downloadEntry(e: SidebarEntry) {
    try {
      setBusy(true);
      const bytes = await adb.pullBytes(e.path);
      // Wrap the buffer in a fresh ArrayBuffer view so the Blob
      // constructor accepts it (Uint8Array<ArrayBufferLike> doesn't
      // satisfy BlobPart's tighter ArrayBuffer constraint under the
      // current TS lib).
      const blob = new Blob([bytes.buffer as ArrayBuffer]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = e.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      // Defer revoke so Safari has a chance to start the download.
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(t("Download failed: {0}", { 0: msg }));
    } finally {
      setBusy(false);
    }
  }

  async function deleteEntry(e: SidebarEntry) {
    if (!confirm(t("Delete {0} from the device?", { 0: e.name }))) return;
    try {
      setBusy(true);
      // Quote the path — an unquoted path with a space would be split into
      // two words and `rm` would target the wrong thing. These entries
      // are always files (scripts/binaries), so no `-r` is needed.
      await adb.shellRemove(e.path);
      await reload();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(t("Delete failed: {0}", { 0: msg }));
    } finally {
      setBusy(false);
    }
  }

  async function infoEntry(e: SidebarEntry) {
    setBusy(true);
    try {
      const out = await session.adb.subprocess.shellProtocol?.isSupported
        ? await (async () => {
            const shell = session.adb.subprocess.shellProtocol!;
            const proc = shell.spawn(["stat", e.path]);
            // `.wait().toString()` decodes UTF-8 — calling
            // `.toString()` on the raw Uint8Array stdout instead would
            // print "114,111,111,116,..." instead of the stat output.
            const r = await proc.wait().toString();
            return (r.stdout ?? "") + (r.stderr ?? "");
          })()
        : "";
      alert(
        `${t("Path:")} ${e.path}\n` +
        `${t("Size:")} ${fmtSize(e.size)}\n` +
        `${t("Modified:")} ${fmtMtime(e.mtimeMs)}\n\n` +
        `--- stat ---\n${out.trim() || t("(no output)")}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(t("stat failed: {0}", { 0: msg }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shell-files">
      {kind === "script" && (
        <BenchmarksSection adb={adb} onRunCommand={onRunCommand} />
      )}
      <div className="shell-files-head">
        <code className="shell-files-dir" title={dir}>{dir}</code>
        <button className="ghost small" onClick={reload} disabled={busy} title={t("Refresh")}>
          ⟳
        </button>
      </div>
      <div className="shell-files-actions">
        <button
          className="primary"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          {t("+ Upload {0}", { 0: kind === "script" ? "script" : "binary" })}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          style={{ display: "none" }}
          accept={kind === "script" ? ".sh,.bash,text/*" : undefined}
          onChange={(e) => uploadFiles(e.target.files)}
        />
      </div>
      {status && <div className="shell-files-status">{status}</div>}
      {error && <div className="shell-files-error">{error}</div>}
      {entries === null ? (
        <div className="shell-files-empty">{t("Loading…")}</div>
      ) : entries.length === 0 ? (
        <div className="shell-files-empty">
          {t("No files yet. Upload one above to get started.")}</div>
      ) : (
        <ul className="shell-files-list">
          {entries.map((e) => (
            <FileRow
              key={e.path}
              entry={e}
              kind={kind}
              busy={busy}
              onRun={() => runEntry(e)}
              onEdit={() => void editEntry(e)}
              onRename={() => renameEntry(e)}
              onCopy={() => copyPath(e)}
              onDownload={() => downloadEntry(e)}
              onDelete={() => deleteEntry(e)}
              onInfo={() => infoEntry(e)}
            />
          ))}
        </ul>
      )}

      {editFile && (
        <ShellEditorDialog
          title={editFile.entry.name}
          icon="📜"
          value={editFile.content}
          onChange={(v) =>
            setEditFile((prev) => (prev ? { ...prev, content: v } : prev))
          }
          onSave={() => void saveEditFile()}
          onClose={() => setEditFile(null)}
          busy={editBusy}
          error={editError}
          note={
            <>
              {editFile.entry.path} ·{" "}
              {editFile.content === editFile.saved ? (
                "no changes"
              ) : (
                "unsaved changes"
              )}
            </>
          }
        />
      )}
    </div>
  );
}

// ── File row with right-click menu ─────────────────────────────────────────

interface FileRowProps {
  entry: SidebarEntry;
  kind: Kind;
  busy: boolean;
  onRun(): void;
  onEdit(): void;
  onRename(): void;
  onCopy(): void;
  onDownload(): void;
  onDelete(): void;
  onInfo(): void;
}

function FileRow({
  entry, kind, busy, onRun, onEdit, onRename, onCopy, onDownload, onDelete, onInfo,
}: FileRowProps) {
  const { t } = useI18n();
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const handler = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest(".shell-file-menu")) return;
      setMenu(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menu]);

  function openMenu(e: React.MouseEvent) {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY });
  }

  function closeAnd(fn: () => void) {
    setMenu(null);
    fn();
  }

  return (
    <div ref={rootRef} className="shell-file-item">
      <button
        className="shell-file-main"
        disabled={busy}
        onDoubleClick={onRun}
        onContextMenu={openMenu}
        title={`${entry.path}\nDouble-click: run · Right-click for more`}
      >
        <span className="shell-file-icon">{kind === "script" ? "📜" : "⚙"}</span>
        <span className="shell-file-meta">
          <span className="shell-file-name">{entry.name}</span>
          <span className="shell-file-sub">
            {fmtSize(entry.size)} · {fmtMtime(entry.mtimeMs)}
          </span>
        </span>
      </button>
      <button
        className="shell-file-run"
        disabled={busy}
        onClick={onRun}
        title={t("Run")}
        aria-label={`Run ${entry.name}`}
      >
        ▶
      </button>
      {menu && (
        <div
          className="shell-file-menu"
          style={{ left: menu.x, top: menu.y }}
          role="menu"
        >
          <MenuItem onClick={() => closeAnd(onRun)}>{t("▶ Run")}</MenuItem>
          {kind === "script" && (
            <MenuItem onClick={() => closeAnd(onEdit)}>{t("✎ Edit script…")}</MenuItem>
          )}
          <MenuItem onClick={() => closeAnd(onRename)}>{t("✎ Rename…")}</MenuItem>
          <MenuItem onClick={() => closeAnd(onCopy)}>{t("⎘ Copy path")}</MenuItem>
          <MenuItem onClick={() => closeAnd(onDownload)}>{t("⤓ Download")}</MenuItem>
          <MenuItem onClick={() => closeAnd(onInfo)}>{t("ℹ Info")}</MenuItem>
          <MenuItem onClick={() => closeAnd(onDelete)} danger>{t("🗑 Delete")}</MenuItem>
        </div>
      )}
    </div>
  );
}

function MenuItem(
  { onClick, children, danger }:
  { onClick: () => void; children: React.ReactNode; danger?: boolean },
) {
  return (
    <button
      role="menuitem"
      className={`shell-file-menu-item${danger ? " danger" : ""}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

// Re-export for typecheck to keep the symbol alive without unused warnings.
export type { AdbClient };