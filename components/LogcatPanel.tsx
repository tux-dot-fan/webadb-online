"use client";

import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { getAdbClient, type AdbSession } from "@/lib/adb-client";
import { useI18n } from "@/lib/i18n/provider";

interface Props {
  session: AdbSession;
}

// ---------------------------------------------------------------------------
// Types

interface LogLine {
  id: number;
  raw: string;
  /** ANSI-stripped raw line — used for search matching. */
  plain: string;
  time: string;
  pid: string;
  tid: string;
  level: "V" | "D" | "I" | "W" | "E" | "F" | "?";
  tag: string;
  message: string;
  pkg: string;
}

type Level = LogLine["level"];

interface Filters {
  /** Selected values per facet; empty means no restriction. Multi-select. */
  tags: string[];
  pids: string[];
  tids: string[];
  pkgs: string[];
  /** Selected severities; empty means all. Multi-select. */
  levels: Level[];
}

const EMPTY_FILTERS: Filters = {
  tags: [],
  pids: [],
  tids: [],
  pkgs: [],
  levels: [],
};

type Mode = "live" | "history";

// ---------------------------------------------------------------------------
// ANSI parser (lightweight — no xterm dependency)

const FG_COLORS: Record<number, string> = {
  30: "#1c1c1c", 31: "#ff6b6b", 32: "#51d88a", 33: "#ffb547",
  34: "#4ea1ff", 35: "#c678dd", 36: "#56b6c2", 37: "#e6ebf5",
  90: "#5c6370", 91: "#ff8787", 92: "#7ed4a8", 93: "#ffcb6b",
  94: "#7eb8ff", 95: "#e29bf2", 96: "#9bd6e2", 97: "#ffffff",
};
const BG_COLORS: Record<number, string> = {
  40: "#1c1c1c", 41: "#5c1f1f", 42: "#1f3d29", 43: "#5c4a1f",
  44: "#1f335c", 45: "#3d1f5c", 46: "#1f4d4d", 47: "#3d3d3d",
};

function styleForParams(params: number[], prev: React.CSSProperties): React.CSSProperties {
  const style: React.CSSProperties = { ...prev };
  for (let i = 0; i < params.length; i++) {
    const p = params[i];
    if (p === 0) return {};
    else if (p === 1) style.fontWeight = "bold";
    else if (p === 2) style.opacity = 0.6;
    else if (p === 3) style.fontStyle = "italic";
    else if (p === 4) style.textDecoration = "underline";
    else if (p === 22) { style.fontWeight = undefined; style.opacity = undefined; }
    else if (p === 23) style.fontStyle = undefined;
    else if (p === 24) style.textDecoration = undefined;
    else if (p === 39) style.color = undefined;
    else if (p === 49) style.backgroundColor = undefined;
    else if (p >= 30 && p <= 37) style.color = FG_COLORS[p];
    else if (p >= 40 && p <= 47) style.backgroundColor = BG_COLORS[p];
    else if (p >= 90 && p <= 97) style.color = FG_COLORS[p];
    else if (p >= 100 && p <= 107) style.backgroundColor = BG_COLORS[p];
    else if (p === 38 && params[i + 1] === 5) { style.color = ansi256(params[i + 2]); i += 2; }
    else if (p === 48 && params[i + 1] === 5) { style.backgroundColor = ansi256(params[i + 2]); i += 2; }
  }
  return style;
}

function ansi256(n: number): string {
  if (n < 8) return ["#1c1c1c", "#ff6b6b", "#51d88a", "#ffb547", "#4ea1ff", "#c678dd", "#56b6c2", "#e6ebf5"][n];
  if (n < 16) return ["#5c6370", "#ff8787", "#7ed4a8", "#ffcb6b", "#7eb8ff", "#e29bf2", "#9bd6e2", "#ffffff"][n - 8];
  if (n >= 232) { const v = 8 + (n - 232) * 10; return `rgb(${v},${v},${v})`; }
  const i = n - 16;
  const r = Math.floor((i / 36) * 51);
  const g = Math.floor(((i / 6) % 6) * 51);
  const b = (i % 6) * 51;
  return `rgb(${r},${g},${b})`;
}

interface AnsiSpan { text: string; style: React.CSSProperties; }

function parseAnsi(line: string): AnsiSpan[] {
  const spans: AnsiSpan[] = [];
  let buf = ""; let style: React.CSSProperties = {}; let i = 0;
  while (i < line.length) {
    const c = line.charCodeAt(i);
    if (c === 27 && line.charCodeAt(i + 1) === 91) {
      if (buf) { spans.push({ text: buf, style }); buf = ""; }
      let j = i + 2;
      while (j < line.length && (line.charCodeAt(j) < 0x40 || line.charCodeAt(j) > 0x7e)) j++;
      const params = line.slice(i + 2, j).split(";")
        .filter((s) => s.length > 0).map(Number).filter(Number.isFinite);
      if (j < line.length) {
        if (line[j] === "m") style = styleForParams(params, style);
        i = j + 1; continue;
      }
      buf += line.slice(i); i = line.length; continue;
    }
    buf += line[i]; i++;
  }
  if (buf) spans.push({ text: buf, style });
  return spans;
}

function stripAnsi(s: string): string {
  return s.replace(/\u001b\[[0-9;]*m/g, "");
}

// ---------------------------------------------------------------------------
// Line parsing

const LINE_RE = /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3})\s+(\d+)\s+(\d+)\s+([VDIWEFA])\s+([^:]+):\s?(.*)$/;

function parseLine(raw: string, id: number, pkgFor: (pid: string) => string): LogLine {
  const clean = stripAnsi(raw);
  const m = LINE_RE.exec(clean);
  if (!m) {
    return {
      id, raw, plain: clean,
      time: "", pid: "", tid: "",
      level: "?", tag: "", message: clean, pkg: "",
    };
  }
  const [, time, pid, tid, levelStr, tag, message] = m;
  return {
    id, raw, plain: clean,
    time, pid, tid,
    level: levelStr as LogLine["level"],
    tag: tag.trim(), message,
    pkg: pkgFor(pid),
  };
}

const LEVEL_ORDER: LogLine["level"][] = ["F", "E", "W", "I", "D", "V", "?"];
const LEVEL_LABEL: Record<LogLine["level"], string> = {
  F: "FATAL", E: "ERROR", W: "WARN", I: "INFO", D: "DEBUG", V: "VERBOSE", "?": "LOG",
};
const LEVEL_RANK: Record<LogLine["level"], number> = {
  F: 5, E: 4, W: 3, I: 2, D: 1, V: 0, "?": -1,
};

const SEVERITIES: Array<{ value: Level | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "F", label: "FATAL" },
  { value: "E", label: "ERROR" },
  { value: "W", label: "WARN" },
  { value: "I", label: "INFO" },
  { value: "D", label: "DEBUG" },
  { value: "V", label: "VERBOSE" },
  { value: "?", label: "LOG" },
];

function levelClass(level: LogLine["level"]): string {
  return "lv-" + (level === "?" ? "U" : level);
}

function shortTime(time: string): string {
  if (!time) return "—";
  return time.replace(/^\d{2}-\d{2}\s+/, "");
}

// ---------------------------------------------------------------------------
// Highlighting helpers

interface TextPart { text: string; hit: boolean; }

function splitHighlight(text: string, queries: string[], regexMode: boolean): TextPart[] {
  const active = queries.filter((q) => q.length > 0);
  if (active.length === 0) return [{ text, hit: false }];
  const patterns: string[] = [];
  for (const q of active) {
    if (regexMode) {
      try { new RegExp(q, "gi"); patterns.push(`(?:${q})`); } catch { /* skip invalid */ }
    } else {
      patterns.push(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    }
  }
  if (patterns.length === 0) return [{ text, hit: false }];
  const re = new RegExp(patterns.join("|"), "gi");
  const parts: TextPart[] = [];
  let last = 0;
  let count = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null && count < 200) {
    if (m[0].length === 0) { re.lastIndex++; continue; }
    if (m.index > last) parts.push({ text: text.slice(last, m.index), hit: false });
    parts.push({ text: m[0], hit: true });
    last = m.index + m[0].length;
    count++;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts.length ? parts : [{ text, hit: false }];
}

function compileQueries(queries: string[], regexMode: boolean): Array<RegExp | string> {
  const out: Array<RegExp | string> = [];
  for (const q of queries) {
    if (!q) continue;
    if (regexMode) {
      try { out.push(new RegExp(q, "i")); } catch { out.push(q.toLowerCase()); }
    } else {
      out.push(q.toLowerCase());
    }
  }
  return out;
}

function matchesQueries(plain: string, matchers: Array<RegExp | string>): boolean {
  for (const m of matchers) {
    if (typeof m === "string") {
      if (!plain.toLowerCase().includes(m)) return false;
    } else if (!m.test(plain)) {
      return false;
    }
  }
  return true;
}

function MessageText({
  line, queries, regexMode,
}: { line: LogLine; queries: string[]; regexMode: boolean }): ReactNode {
  if (queries.length === 0) {
    const spans = parseAnsi(line.message);
    return spans.map((s, i) => <span key={i} style={s.style}>{s.text}</span>);
  }
  const text = stripAnsi(line.message);
  return splitHighlight(text, queries, regexMode).map((p, i) =>
    p.hit ? <span key={i} className="logcat-hl">{p.text}</span> : <span key={i}>{p.text}</span>,
  );
}

// ---------------------------------------------------------------------------
// Download / clipboard helpers

function downloadText(text: string, filename: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Clipboard denied — fall back to a hidden textarea.
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); } catch { /* ignore */ }
  document.body.removeChild(ta);
}

// ---------------------------------------------------------------------------
// Component

const BUFFER_SIZE_OPTIONS = [2000, 5000, 8000, 20000] as const;
type BufferSize = (typeof BUFFER_SIZE_OPTIONS)[number];

export function LogcatPanel({ session }: Props) {
  const { t } = useI18n();

  const [mode, setMode] = useState<Mode>("live");
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [tagSpec, setTagSpec] = useState("");
  const [historyLines, setHistoryLines] = useState(2000);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [textFilter, setTextFilter] = useState("");
  const [textFilters, setTextFilters] = useState<string[]>([]);
  const [regexMode, setRegexMode] = useState(false);
  const [wrap, setWrap] = useState(false);
  const [follow, setFollow] = useState(true);
  const [bufferSize, setBufferSize] = useState<BufferSize>(8000);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [copied, setCopied] = useState<"line" | "message" | null>(null);
  const [filtersOpen, setFiltersOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try { return localStorage.getItem("webadb.logcat.filtersOpen") !== "0"; } catch { return true; }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sideWidth, setSideWidth] = useState<number>(() => {
    if (typeof window === "undefined") return 190;
    try {
      const v = Number(localStorage.getItem("webadb.logcat.sideWidth"));
      return Number.isFinite(v) && v >= 130 && v <= 600 ? v : 190;
    } catch { return 190; }
  });
  const [colWidths, setColWidths] = useState<{ time: number; level: number; tag: number }>(() => {
    const def = { time: 84, level: 54, tag: 116 };
    if (typeof window === "undefined") return def;
    try {
      const raw = JSON.parse(localStorage.getItem("webadb.logcat.colWidths") ?? "null");
      if (raw && typeof raw === "object") {
        return {
          time: Math.min(240, Math.max(48, Number(raw.time) || def.time)),
          level: Math.min(160, Math.max(40, Number(raw.level) || def.level)),
          tag: Math.min(420, Math.max(48, Number(raw.tag) || def.tag)),
        };
      }
      return def;
    } catch { return def; }
  });
  const [atBottom, setAtBottom] = useState(true);
  const [rev, forceRender] = useState(0);

  const toggleSelected = useCallback((id: number) => {
    setSelectedId((prev) => (prev === id ? null : id));
  }, []);

  const linesRef = useRef<LogLine[]>([]);
  const pendingRef = useRef<LogLine[]>([]);
  const nextIdRef = useRef(0);
  const procRef = useRef<{ kill(): void; stdout: ReadableStream<Uint8Array> } | null>(null);
  const outRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const pkgCacheRef = useRef<Map<string, string>>(new Map());
  const pkgLookupRunning = useRef(false);
  const pausedRef = useRef(false);
  const bufferSizeRef = useRef<BufferSize>(8000);
  const atBottomRef = useRef(true);
  const followRef = useRef(true);
  const lastPinRef = useRef(0);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const renderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // -- effects --------------------------------------------------------------

  useEffect(() => { followRef.current = follow; }, [follow]);

  function pinToBottom(): void {
    const el = outRef.current;
    if (!el) return;
    lastPinRef.current = performance.now();
    el.scrollTop = el.scrollHeight;
  }

  useEffect(() => {
    const el = outRef.current;
    if (!el) return;
    const onScroll = () => {
      // Ignore scroll events produced by our own pin-to-bottom; when the list
      // grows while pinned the browser can emit one and it used to drop Follow.
      if (performance.now() - lastPinRef.current < 120) return;
      const at = el.scrollHeight - el.scrollTop - el.clientHeight < 30;
      atBottomRef.current = at;
      setAtBottom(at);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  // Keep the tail pinned while Follow is on and the user has not scrolled away.
  // Runs after layout (so scrollHeight includes the new rows) and re-pins on the
  // next frame as a safety net for late layout (wrapped text, fonts, detail panel).
  useLayoutEffect(() => {
    if (!followRef.current || pausedRef.current || !atBottomRef.current) return;
    const el = outRef.current;
    if (!el) return;
    pinToBottom();
    const id = requestAnimationFrame(() => {
      if (followRef.current && atBottomRef.current && !pausedRef.current) pinToBottom();
    });
    return () => cancelAnimationFrame(id);
  });

  useEffect(() => {
    return () => {
      procRef.current?.kill();
      procRef.current = null;
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      if (renderTimerRef.current) clearTimeout(renderTimerRef.current);
    };
  }, [session]);

  useEffect(() => {
    try { localStorage.setItem("webadb.logcat.filtersOpen", filtersOpen ? "1" : "0"); } catch { /* ignore */ }
  }, [filtersOpen]);

  useEffect(() => {
    try { localStorage.setItem("webadb.logcat.sideWidth", String(Math.round(sideWidth))); } catch { /* ignore */ }
  }, [sideWidth]);

  useEffect(() => {
    try { localStorage.setItem("webadb.logcat.colWidths", JSON.stringify(colWidths)); } catch { /* ignore */ }
  }, [colWidths]);

  useEffect(() => {
    if (!info) return;
    const id = setTimeout(() => setInfo(null), 5000);
    return () => clearTimeout(id);
  }, [info]);

  useEffect(() => {
    if (!paused) return;
    const id = setInterval(() => setPendingCount(pendingRef.current.length), 200);
    return () => clearInterval(id);
  }, [paused]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onDown = (e: PointerEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSettingsOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [settingsOpen]);

  // "/" focuses search when this logcat window is focused / hovered.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) return;
      }
      const panel = panelRef.current;
      if (!panel) return;
      const involved =
        panel.contains(document.activeElement) ||
        panel.matches(":hover") ||
        panel.closest(".desktop-window.focused") !== null;
      if (!involved) return;
      e.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // -- buffer helpers -------------------------------------------------------

  function pkgFor(pid: string): string {
    if (!pid) return "";
    return pkgCacheRef.current.get(pid) ?? "";
  }

  /**
   * Coalesce live log updates into a frame-paced render.
   *
   * The reader can deliver several chunks per frame; forcing a React
   * render for every chunk kept the main thread busy filtering and
   * reconciling thousands of rows, so typing in the search box stalled.
   * New lines still go into `linesRef` immediately — only the repaint is
   * throttled (80 ms), which leaves idle slices for input events.
   */
  function scheduleRender(): void {
    if (renderTimerRef.current) return;
    renderTimerRef.current = setTimeout(() => {
      renderTimerRef.current = null;
      forceRender((n) => n + 1);
    }, 80);
  }

  function appendLines(out: LogLine[]): void {
    if (out.length === 0) return;
    linesRef.current.push(...out);
    const cap = bufferSizeRef.current;
    if (linesRef.current.length > cap) {
      linesRef.current = linesRef.current.slice(-cap);
    }
    scheduleRender();
  }

  /** Push parsed lines into the buffer while not paused. */
  function ingest(raws: string[]): void {
    if (raws.length === 0) return;
    const out: LogLine[] = [];
    for (const r of raws) {
      if (!r) continue;
      out.push(parseLine(r, nextIdRef.current++, pkgFor));
    }
    if (out.length === 0) return;
    if (pausedRef.current) {
      // Freeze the visible list: buffer new lines separately, bounded by cap.
      pendingRef.current.push(...out);
      const cap = bufferSizeRef.current;
      if (pendingRef.current.length > cap) {
        pendingRef.current = pendingRef.current.slice(-cap);
      }
      return;
    }
    appendLines(out);
  }

  function flushPending(): void {
    const pending = pendingRef.current;
    pendingRef.current = [];
    setPendingCount(0);
    if (pending.length > 0) appendLines(pending);
  }

  async function refreshPkgCache(): Promise<void> {
    if (pkgLookupRunning.current) return;
    pkgLookupRunning.current = true;
    try {
      const client = getAdbClient();
      const procs = await client.getProcessList();
      const m = pkgCacheRef.current;
      for (const p of procs) {
        if (!p.pid) continue;
        if (p.name.includes(".")) m.set(String(p.pid), p.name);
      }
      for (const line of linesRef.current) {
        if (!line.pkg && line.pid) {
          const pkg = m.get(line.pid);
          if (pkg) line.pkg = pkg;
        }
      }
      for (const line of pendingRef.current) {
        if (!line.pkg && line.pid) {
          const pkg = m.get(line.pid);
          if (pkg) line.pkg = pkg;
        }
      }
      scheduleRender();
    } catch {
      // Non-fatal — package lookup is best-effort.
    } finally {
      pkgLookupRunning.current = false;
    }
  }

  // -- capture actions ------------------------------------------------------

  function clearLines(): void {
    if (renderTimerRef.current) {
      clearTimeout(renderTimerRef.current);
      renderTimerRef.current = null;
    }
    linesRef.current = [];
    pendingRef.current = [];
    nextIdRef.current = 0;
    pausedRef.current = false;
    setPaused(false);
    setPendingCount(0);
    setSelectedId(null);
    atBottomRef.current = true;
    setAtBottom(true);
    forceRender((n) => n + 1);
  }

  async function start(target: Mode = mode): Promise<void> {
    if (running || starting) return;
    setMode(target);
    setError(null);
    setInfo(null);
    setSettingsOpen(false);
    clearLines();
    setStarting(true);

    const client = getAdbClient();
    const extraArgs: string[] = [];
    // Live means "from now on": without -T the device replays its whole ring
    // buffer first, which looks like it is digging up old logs.
    if (target === "live") extraArgs.push("-T", "1");
    if (target === "history") extraArgs.push("-d", "-T", String(Math.max(1, historyLines)));

    try {
      const proc = await client.startLogcat([
        "-v", "color",
        ...extraArgs,
        ...(tagSpec ? ["-s", tagSpec] : []),
      ]);
      procRef.current = proc;
      setRunning(true);
      setStarting(false);
      void refreshPkgCache();

      const decoder = new TextDecoder("utf-8", { fatal: false });
      let carry = "";
      (async () => {
        const stream = proc.stdout as unknown as ReadableStream<Uint8Array>;
        const reader = stream.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const text = decoder.decode(value, { stream: true });
            const parts = (carry + text).split("\n");
            carry = parts.pop() ?? "";
            ingest(parts);
          }
          if (carry) ingest([carry]);
        } catch {
          // Stream closed or errored — normal on stop/disconnect.
        } finally {
          reader.releaseLock();
        }
        if (procRef.current === proc) {
          procRef.current = null;
          setRunning(false);
          if (pausedRef.current) {
            pausedRef.current = false;
            setPaused(false);
            flushPending();
          }
          if (target === "history") {
            setInfo(t("Captured {0} line(s) from device history.", { 0: linesRef.current.length }));
          }
        }
      })();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setRunning(false);
      setStarting(false);
    }
  }

  function stop(): void {
    procRef.current?.kill();
    procRef.current = null;
    if (pausedRef.current) {
      pausedRef.current = false;
      setPaused(false);
      flushPending();
    }
    setRunning(false);
    setInfo(t("Stopped."));
  }

  function togglePause(): void {
    if (pausedRef.current) {
      pausedRef.current = false;
      setPaused(false);
      flushPending();
    } else {
      pausedRef.current = true;
      setPaused(true);
      setPendingCount(0);
    }
  }

  function clearAll(): void {
    clearLines();
    setError(null);
    setInfo(null);
  }

  function changeBufferSize(n: BufferSize): void {
    setBufferSize(n);
    bufferSizeRef.current = n;
    let trimmed = false;
    if (linesRef.current.length > n) {
      linesRef.current = linesRef.current.slice(-n);
      trimmed = true;
    }
    if (pendingRef.current.length > n) {
      pendingRef.current = pendingRef.current.slice(-n);
      setPendingCount(pendingRef.current.length);
    }
    if (trimmed) forceRender((x) => x + 1);
  }

  async function clearDeviceBuffer(): Promise<void> {
    if (running || starting) return;
    if (typeof window !== "undefined" && !window.confirm(t("Clear the device logcat buffer? This cannot be undone."))) {
      return;
    }
    try {
      await getAdbClient().clearLogcatBuffer();
      setInfo(t("Device log buffer cleared."));
      setSettingsOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function exportVisible(visible: LogLine[]): void {
    if (visible.length === 0) return;
    const text = visible.map((l) => l.raw).join("\n") + "\n";
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    downloadText(text, `logcat-${stamp}.log`);
    setInfo(t("Exported {0} line(s).", { 0: visible.length }));
  }

  function saveLine(line: LogLine): void {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    downloadText(line.raw + "\n", `logcat-line-${stamp}.log`);
    setInfo(t("Saved 1 line."));
  }

  function flashCopied(kind: "line" | "message"): void {
    setCopied(kind);
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => setCopied(null), 1200);
  }

  async function copyLineRaw(line: LogLine): Promise<void> {
    await copyText(line.raw);
    flashCopied("line");
  }

  async function copyLineMessage(line: LogLine): Promise<void> {
    await copyText(stripAnsi(line.message));
    flashCopied("message");
  }

  function resetFilters(): void {
    setFilters(EMPTY_FILTERS);
    setTextFilters([]);
    setTextFilter("");
  }

  function startSideResize(e: ReactPointerEvent<HTMLDivElement>): void {
    if (e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startW = sideWidth;
    const body = outRef.current?.closest(".logcat-body") as HTMLElement | null;
    const maxW = Math.max(220, (body?.clientWidth ?? 900) - 260);
    const onMove = (ev: PointerEvent) => {
      const next = Math.min(maxW, Math.max(130, startW + ev.clientX - startX));
      setSideWidth(next);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function startColResize(e: ReactPointerEvent<HTMLSpanElement>, key: "time" | "level" | "tag"): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = colWidths[key];
    const limits = { time: [48, 240], level: [40, 160], tag: [48, 420] } as const;
    const [min, max] = limits[key];
    const onMove = (ev: PointerEvent) => {
      const next = Math.min(max, Math.max(min, startW + ev.clientX - startX));
      setColWidths((prev) => ({ ...prev, [key]: next }));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function toggleFollow(): void {
    const next = !follow;
    setFollow(next);
    followRef.current = next;
    if (next) {
      atBottomRef.current = true;
      setAtBottom(true);
      pinToBottom();
    }
  }

  function jumpToLatest(): void {
    if (pausedRef.current) {
      pausedRef.current = false;
      setPaused(false);
      flushPending();
    }
    setFollow(true);
    followRef.current = true;
    atBottomRef.current = true;
    setAtBottom(true);
    pinToBottom();
  }

  function toggleFilter(key: "tags" | "pids" | "tids" | "pkgs", value: string): void {
    setFilters((prev) => ({
      ...prev,
      [key]: prev[key].includes(value)
        ? prev[key].filter((item) => item !== value)
        : [...prev[key], value],
    }));
  }

  function applyLevel(level: Level | "all"): void {
    setFilters((prev) => {
      if (level === "all") return { ...prev, levels: [] };
      const next = prev.levels.includes(level)
        ? prev.levels.filter((item) => item !== level)
        : [...prev.levels, level];
      return { ...prev, levels: next };
    });
  }

  // -- derived values -------------------------------------------------------

  // Filtering is deferred: the input stays on the urgent path so every
  // keystroke paints immediately, while the expensive scan/repaint of up
  // to 8000 log lines happens in the background render React can interrupt.
  const deferredTextFilter = useDeferredValue(textFilter);
  const deferredTextFilters = useDeferredValue(textFilters);

  const textQueries = useMemo(() => {
    const typed = deferredTextFilter.trim();
    return [...deferredTextFilters, ...(typed ? [typed] : [])];
  }, [deferredTextFilters, deferredTextFilter]);

  const visibleLines = useMemo(() => {
    const matchers = compileQueries(textQueries, regexMode);
    return linesRef.current.filter((line) => {
      if (filters.tags.length > 0 && !filters.tags.includes(line.tag)) return false;
      if (filters.pids.length > 0 && !filters.pids.includes(line.pid)) return false;
      if (filters.tids.length > 0 && !filters.tids.includes(line.tid)) return false;
      if (filters.pkgs.length > 0 && !filters.pkgs.includes(line.pkg)) return false;
      if (filters.levels.length > 0 && !filters.levels.includes(line.level)) return false;
      if (!matchesQueries(line.plain, matchers)) return false;
      return true;
    });
  }, [rev, filters, textQueries, regexMode]);

  const chipUniverse = useMemo(() => {
    return deriveUniverse(linesRef.current);
  }, [rev]);

  const selectedLine = useMemo(() => {
    if (selectedId == null) return null;
    return visibleLines.find((line) => line.id === selectedId) ?? null;
  }, [selectedId, visibleLines]);

  useEffect(() => {
    if (selectedId != null && !selectedLine) setSelectedId(null);
  }, [selectedId, selectedLine]);

  const activeFilterCount =
    (filters.tags.length > 0 ? 1 : 0) +
    (filters.pids.length > 0 ? 1 : 0) +
    (filters.tids.length > 0 ? 1 : 0) +
    (filters.pkgs.length > 0 ? 1 : 0) +
    (filters.levels.length > 0 ? 1 : 0);

  const statusLabel = error
    ? t("Error")
    : running
      ? paused
        ? t("Paused")
        : mode === "history"
          ? t("Loading")
          : t("Streaming")
      : starting
        ? t("Starting…")
        : linesRef.current.length > 0
          ? t("Stopped")
          : t("Idle");

  const statusClass = error
    ? "is-error"
    : running
      ? paused
        ? "is-paused"
        : "is-live"
      : "is-idle";

  const activeChips: Array<{ key: string; label: string; clear: () => void }> = [];
  for (const value of filters.tags) {
    activeChips.push({
      key: `tag-${value}`, label: `tag: ${value}`,
      clear: () => setFilters((f) => ({ ...f, tags: f.tags.filter((v) => v !== value) })),
    });
  }
  for (const value of filters.pids) {
    activeChips.push({
      key: `pid-${value}`, label: `pid: ${value}`,
      clear: () => setFilters((f) => ({ ...f, pids: f.pids.filter((v) => v !== value) })),
    });
  }
  for (const value of filters.tids) {
    activeChips.push({
      key: `tid-${value}`, label: `tid: ${value}`,
      clear: () => setFilters((f) => ({ ...f, tids: f.tids.filter((v) => v !== value) })),
    });
  }
  for (const value of filters.pkgs) {
    activeChips.push({
      key: `pkg-${value}`, label: value,
      clear: () => setFilters((f) => ({ ...f, pkgs: f.pkgs.filter((v) => v !== value) })),
    });
  }
  for (const term of textFilters) {
    activeChips.push({
      key: `text-${term}`,
      label: `text: ${term}`,
      clear: () => setTextFilters((list) => list.filter((item) => item !== term)),
    });
  }
  for (const level of filters.levels) {
    activeChips.push({
      key: `level-${level}`,
      label: t(LEVEL_LABEL[level]),
      clear: () =>
        setFilters((f) => ({
          ...f,
          levels: f.levels.filter((item) => item !== level),
        })),
    });
  }

  const showJump = paused && pendingCount > 0 && running
    ? true
    : !atBottom && visibleLines.length > 0;

  // -- render ---------------------------------------------------------------

  return (
    <section
      ref={panelRef}
      className="panel logcat-shell"
      aria-label={t("Logcat")}
    >
      <div className="logcat-top">
        <div className="logcat-top-row">
          <span className={`logcat-status ${statusClass}`} title={statusLabel}>
            <span className="logcat-status-dot" />
            {statusLabel}
          </span>

          <div className="seg-control logcat-mode" role="tablist" aria-label={t("Capture mode")}>
            {(["live", "history"] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={"seg" + (mode === m ? " active" : "")}
                onClick={() => void start(m)}
                disabled={running || starting}
                title={
                  m === "live"
                    ? t("Stream only new lines from now on (-T 1)")
                    : t("Dump the device's log ring buffer, then stop (-d)")
                }
                role="tab"
                aria-selected={mode === m}
              >
                {m === "live" ? t("Live") : t("History")}
              </button>
            ))}
          </div>

          {running && (
            <>
              <button type="button" onClick={togglePause}>
                {paused ? t("▶ Resume") : t("⏸ Pause")}
              </button>
              <button type="button" onClick={stop} className="danger">
                {t("■ Stop")}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={clearAll}
            disabled={linesRef.current.length === 0 && pendingRef.current.length === 0 && !running}
            title={t("Clear captured lines from this window")}
          >
            {t("Clear")}
          </button>

          <span className="logcat-top-spacer" />

          <button
            type="button"
            className={"logcat-tool-btn" + (filtersOpen ? " is-active" : "")}
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            title={t("Show or hide filters")}
          >
            {t("Filters")}
            {activeFilterCount > 0 && <span className="logcat-badge">{activeFilterCount}</span>}
          </button>

          <div className="logcat-settings-wrap" ref={settingsRef}>
            <button
              type="button"
              className={"logcat-tool-btn" + (settingsOpen ? " is-active" : "")}
              onClick={() => setSettingsOpen((v) => !v)}
              aria-expanded={settingsOpen}
              title={t("Capture settings")}
            >
              {t("Setup")}
            </button>
            {settingsOpen && (
              <div className="logcat-settings" role="dialog" aria-label={t("Capture settings")}>
                <div className="logcat-settings-head">
                  <strong>{t("Capture settings")}</strong>
                  <button
                    type="button"
                    className="logcat-icon-btn"
                    onClick={() => setSettingsOpen(false)}
                    aria-label={t("Close")}
                    title={t("Close")}
                  >
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </div>

                <label className="logcat-field">
                  <span>{t("Tag spec")}</span>
                  <input
                    value={tagSpec}
                    onChange={(e) => setTagSpec(e.target.value)}
                    placeholder="*:E ActivityManager:V"
                    disabled={running || starting}
                    spellCheck={false}
                  />
                </label>
                <div className="logcat-field-hint">
                  {t("Applied when a capture starts. Space-separated tag:level pairs.")}
                </div>

                <div className="logcat-field-row">
                  <label className="logcat-field">
                    <span>{t("Buffer")}</span>
                    <select
                      value={bufferSize}
                      onChange={(e) => changeBufferSize(Number(e.target.value) as BufferSize)}
                    >
                      {BUFFER_SIZE_OPTIONS.map((n) => (
                        <option key={n} value={n}>{n >= 1000 ? `${n / 1000}k` : n}</option>
                      ))}
                    </select>
                  </label>
                  <label className="logcat-field" style={{ opacity: mode === "history" ? 1 : 0.5 }}>
                    <span>{t("History lines")}</span>
                    <input
                      type="number"
                      min={50}
                      max={100000}
                      step={100}
                      value={historyLines}
                      disabled={mode !== "history" || running || starting}
                      onChange={(e) => setHistoryLines(Math.max(50, Number(e.target.value) || 50))}
                    />
                  </label>
                </div>

                <div className="logcat-settings-actions">
                  <button
                    type="button"
                    className="logcat-danger-link"
                    onClick={() => void clearDeviceBuffer()}
                    disabled={running || starting}
                    title={t("Clear device buffer")}
                  >
                    {t("Clear device buffer")}
                  </button>
                  <span className="logcat-field-hint">{t("Local window settings")}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="logcat-query-row">
          <div className="logcat-search">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              ref={searchRef}
              value={textFilter}
              onChange={(e) => setTextFilter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const term = textFilter.trim();
                  if (term) {
                    setTextFilters((list) => (list.includes(term) ? list : [...list, term]));
                    setTextFilter("");
                  }
                  e.preventDefault();
                } else if (e.key === "Backspace" && !textFilter && textFilters.length > 0) {
                  setTextFilters((list) => list.slice(0, -1));
                } else if (e.key === "Escape") {
                  if (textFilter) setTextFilter("");
                  else if (textFilters.length > 0) setTextFilters([]);
                  else e.currentTarget.blur();
                }
              }}
              placeholder={regexMode ? t("Regex search…") : t("Search logs…")}
              title={t("Press Enter to add as a filter")}
              aria-label={t("Search logs")}
              spellCheck={false}
            />
            {textFilter && (
              <button
                type="button"
                className="logcat-search-clear"
                onClick={() => setTextFilter("")}
                aria-label={t("Clear search")}
                title={t("Clear search")}
              >
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            )}
          </div>
          <button
            type="button"
            className={"logcat-opt" + (regexMode ? " is-active" : "")}
            onClick={() => setRegexMode((v) => !v)}
            aria-pressed={regexMode}
            title={t("Use regular expression matching")}
          >
            .*
          </button>
          <button
            type="button"
            className={"logcat-opt" + (wrap ? " is-active" : "")}
            onClick={() => setWrap((v) => !v)}
            aria-pressed={wrap}
            title={t("Wrap long messages")}
          >
            {t("Wrap")}
          </button>
          <button
            type="button"
            className={"logcat-opt" + (follow ? " is-active" : "")}
            onClick={toggleFollow}
            aria-pressed={follow}
            title={t("Follow new lines automatically")}
          >
            {t("Follow")}
          </button>
          <button
            type="button"
            className="logcat-export"
            onClick={() => exportVisible(visibleLines)}
            disabled={visibleLines.length === 0}
            title={t("Export visible lines as a .log file")}
          >
            {t("Export")}
          </button>
        </div>

        {error && (
          <div className="banner error logcat-banner" role="alert">{error}</div>
        )}
        {info && !error && (
          <div className="banner info logcat-banner" role="status">{info}</div>
        )}
      </div>

      <div className="logcat-body panel-fill">
        <aside className={"logcat-side" + (filtersOpen ? "" : " is-hidden")} aria-label={t("Log filters")} style={filtersOpen ? { width: `${sideWidth}px` } : undefined}>
          <div className="logcat-side-head">
            <span>{t("Filters")}</span>
            {activeFilterCount > 0 && (
              <button type="button" className="logcat-side-reset" onClick={resetFilters}>
                {t("Reset")}
              </button>
            )}
          </div>
          <div className="logcat-side-scroll">
            <section className="logcat-facet">
              <div className="logcat-facet-title">{t("Severity")}</div>
              <div className="logcat-facet-list">
                {SEVERITIES.map((s) => {
                  const active =
                    s.value === "all"
                      ? filters.levels.length === 0
                      : filters.levels.includes(s.value);
                  const count = s.value === "all"
                    ? chipUniverse.total
                    : (chipUniverse.levelCounts[s.value] ?? 0);
                  return (
                    <button
                      key={s.value}
                      type="button"
                      className={"logcat-facet-item logcat-sev" + (active ? " active" : "")}
                      onClick={() => applyLevel(s.value)}
                      aria-pressed={active}
                      aria-multiselectable="true"
                    >
                      <span className={"logcat-sev-dot " + levelClass(s.value === "all" ? "?" : s.value)} />
                      <span className="logcat-facet-name">{t(s.label)}</span>
                      <span className="logcat-facet-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {chipUniverse.total > 0 && (
              <>
                <Facet title={t("Tags")} items={chipUniverse.tags} selected={filters.tags} onSelect={(v) => toggleFilter("tags", v)} />
                <Facet title={t("Packages")} items={chipUniverse.pkgs} selected={filters.pkgs} onSelect={(v) => toggleFilter("pkgs", v)} />
                <Facet title={t("Processes")} items={chipUniverse.pids} selected={filters.pids} prefix="pid" onSelect={(v) => toggleFilter("pids", v)} />
                <Facet title={t("Threads")} items={chipUniverse.tids} selected={filters.tids} prefix="tid" onSelect={(v) => toggleFilter("tids", v)} />
              </>
            )}
            {chipUniverse.total === 0 && (
              <div className="logcat-side-empty">{t("Start a capture to populate filters.")}</div>
            )}
          </div>
        </aside>
        {filtersOpen && (
          <div
            className="logcat-splitter"
            role="separator"
            aria-orientation="vertical"
            aria-label={t("Resize filter panel")}
            title={t("Drag to resize · double-click to reset")}
            onPointerDown={startSideResize}
            onDoubleClick={() => setSideWidth(190)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") { e.preventDefault(); setSideWidth((w) => Math.max(130, w - 10)); }
              if (e.key === "ArrowRight") { e.preventDefault(); setSideWidth((w) => Math.min(600, w + 10)); }
            }}
            tabIndex={0}
          />
        )}

        <div className="logcat-main">
          <div className="logcat-active-row">
            {activeChips.map((chip) => (
              <span key={chip.key} className="logcat-active-chip">
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={chip.clear}
                  aria-label={`${t("Remove filter")}: ${chip.label}`}
                  title={t("Remove filter")}
                >
                  <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </span>
            ))}
            {activeChips.length > 0 ? (
              <button type="button" className="logcat-reset-link" onClick={resetFilters}>{t("Reset")}</button>
            ) : (
              <span className="logcat-hint">{t("Click a row to inspect · press / to search")}</span>
            )}
          </div>

          <div className="logcat-list-wrap">
            <div
              ref={outRef}
              className={"logcat-list" + (wrap ? " wrap" : "")}
              role="list"
              aria-label={t("Log lines")}
              style={{
                ["--lc-w-time" as string]: `${colWidths.time}px`,
                ["--lc-w-level" as string]: `${colWidths.level}px`,
                ["--lc-w-tag" as string]: `${colWidths.tag}px`,
              }}
            >
              <div className="logcat-list-head" role="presentation">
                <span className="logcat-hcell">
                  {t("Time")}
                  <span
                    className="logcat-col-resizer"
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={t("Resize column")}
                    onPointerDown={(e) => startColResize(e, "time")}
                    onDoubleClick={() => setColWidths((prev) => ({ ...prev, time: 84 }))}
                  />
                </span>
                <span className="logcat-hcell">
                  {t("Level")}
                  <span
                    className="logcat-col-resizer"
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={t("Resize column")}
                    onPointerDown={(e) => startColResize(e, "level")}
                    onDoubleClick={() => setColWidths((prev) => ({ ...prev, level: 54 }))}
                  />
                </span>
                <span className="logcat-hcell">
                  {t("Tag")}
                  <span
                    className="logcat-col-resizer"
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={t("Resize column")}
                    onPointerDown={(e) => startColResize(e, "tag")}
                    onDoubleClick={() => setColWidths((prev) => ({ ...prev, tag: 116 }))}
                  />
                </span>
                <span>{t("Message")}</span>
              </div>

              {linesRef.current.length === 0 && !running && !starting && (
                <div className="logcat-empty">
                  <strong>{t("No log lines yet.")}</strong>
                  <span>{t("Click Live or History above to start.")}</span>
                </div>
              )}
              {linesRef.current.length === 0 && (running || starting) && (
                <div className="logcat-empty">
                  <strong>{t("Waiting for log lines…")}</strong>
                  <span>{t("New output will appear here.")}</span>
                </div>
              )}
              {visibleLines.length === 0 && linesRef.current.length > 0 && (
                <div className="logcat-empty">
                  <strong>{t("No lines match the current filter.")}</strong>
                  <span>{t("{0} hidden by filters.", { 0: linesRef.current.length })}</span>
                  {(activeFilterCount > 0 || textQueries.length > 0) && (
                    <button
                      type="button"
                      onClick={() => resetFilters()}
                    >
                      {t("Reset filters")}
                    </button>
                  )}
                </div>
              )}

              {visibleLines.map((line) => (
                <LogRow
                  key={line.id}
                  line={line}
                  selected={selectedId === line.id}
                  queries={textQueries}
                  regexMode={regexMode}
                  onToggle={toggleSelected}
                />
              ))}
            </div>

            {showJump && (
              <button
                type="button"
                className="logcat-jump"
                onClick={jumpToLatest}
              >
                {paused && pendingCount > 0
                  ? t("{0} buffered · Resume", { 0: pendingCount })
                  : t("Jump to latest ↓")}
              </button>
            )}
          </div>

          {selectedLine && (
            <LogDetail
              line={selectedLine}
              copied={copied}
              onClose={() => setSelectedId(null)}
              onCopyRaw={() => void copyLineRaw(selectedLine)}
              onCopyMessage={() => void copyLineMessage(selectedLine)}
              onSave={() => saveLine(selectedLine)}
              onFilterTag={selectedLine.tag ? () => toggleFilter("tags", selectedLine.tag) : undefined}
              onFilterPkg={selectedLine.pkg ? () => toggleFilter("pkgs", selectedLine.pkg) : undefined}
              onFilterPid={selectedLine.pid ? () => toggleFilter("pids", selectedLine.pid) : undefined}
              onFilterTid={selectedLine.tid ? () => toggleFilter("tids", selectedLine.tid) : undefined}
            />
          )}
        </div>
      </div>

      <div className="logcat-footer">
        <span>
          {t("Showing {0} of {1} lines", { 0: visibleLines.length, 1: linesRef.current.length })}
        </span>
        <span className="logcat-footer-sep">·</span>
        <span>{t("Buffer {0}/{1}", { 0: linesRef.current.length, 1: bufferSize })}</span>
        {(paused || pendingCount > 0) && running && (
          <>
            <span className="logcat-footer-sep">·</span>
            <span className="logcat-footer-paused">
              {t("Paused · {0} buffered", { 0: pendingCount })}
            </span>
          </>
        )}
        {running && follow && atBottom && (
          <span className="logcat-footer-follow">{t("Following live tail")}</span>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Facet sidebar section

function Facet({
  title, items, selected, prefix, onSelect,
}: {
  title: string;
  items: FacetItem[];
  selected: string[];
  prefix?: string;
  onSelect: (value: string) => void;
}) {
  const missing = selected.filter((value) => !items.some((it) => it.value === value));
  const list = missing.length > 0
    ? [...missing.map((value) => ({ value, count: 0 })), ...items]
    : items;
  if (list.length === 0) return null;
  return (
    <section className="logcat-facet">
      <div className="logcat-facet-title">{title}</div>
      <div className="logcat-facet-list">
        {list.map((it) => {
          const active = selected.includes(it.value);
          return (
            <button
              key={it.value}
              type="button"
              className={"logcat-facet-item" + (active ? " active" : "")}
              onClick={() => onSelect(it.value)}
              aria-pressed={active}
              aria-multiselectable="true"
              title={it.value}
            >
              <span className="logcat-facet-name">
                {prefix ? <span className="logcat-facet-prefix">{prefix} </span> : null}
                {it.value}
              </span>
              <span className="logcat-facet-count">{it.count}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Row

const LogRow = memo(function LogRow({
  line, selected, queries, regexMode, onToggle,
}: {
  line: LogLine;
  selected: boolean;
  queries: string[];
  regexMode: boolean;
  onToggle: (id: number) => void;
}) {
  const { t } = useI18n();
  return (
    <div
      className={
        "logcat-row " + levelClass(line.level) + (selected ? " selected" : "")
      }
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={() => onToggle(line.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle(line.id);
        }
      }}
      title={t("Click to inspect")}
    >
      <span className="logcat-time" title={line.time || undefined}>{shortTime(line.time)}</span>
      <span className="logcat-level">{t(LEVEL_LABEL[line.level])}</span>
      <span className="logcat-tag" title={line.tag || undefined}>{line.tag || "—"}</span>
      <span className="logcat-msg">
        <MessageText line={line} queries={queries} regexMode={regexMode} />
      </span>
    </div>
  );
});

// ---------------------------------------------------------------------------
// Selected line detail drawer

function LogDetail({
  line, copied, onClose, onCopyRaw, onCopyMessage, onSave,
  onFilterTag, onFilterPkg, onFilterPid, onFilterTid,
}: {
  line: LogLine;
  copied: "line" | "message" | null;
  onClose: () => void;
  onCopyRaw: () => void;
  onCopyMessage: () => void;
  onSave: () => void;
  onFilterTag?: () => void;
  onFilterPkg?: () => void;
  onFilterPid?: () => void;
  onFilterTid?: () => void;
}) {
  const { t } = useI18n();
  const detailRef = useRef<HTMLElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
    maxHeight: number;
  } | null>(null);
  const [detailHeight, setDetailHeight] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const v = Number(localStorage.getItem("webadb.logcat.detailHeight"));
      return Number.isFinite(v) && v >= 70 && v <= 900 ? v : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (detailHeight == null) return;
    try {
      localStorage.setItem("webadb.logcat.detailHeight", String(Math.round(detailHeight)));
    } catch { /* ignore */ }
  }, [detailHeight]);

  function onResizeStart(e: ReactPointerEvent<HTMLDivElement>): void {
    const el = detailRef.current;
    if (!el) return;
    const containerH = el.parentElement?.clientHeight ?? window.innerHeight;
    dragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startHeight: el.getBoundingClientRect().height,
      maxHeight: Math.max(120, Math.round(containerH * 0.7)),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  }

  function onResizeMove(e: ReactPointerEvent<HTMLDivElement>): void {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const next = Math.round(
      Math.min(d.maxHeight, Math.max(70, d.startHeight + d.startY - e.clientY)),
    );
    setDetailHeight(next);
  }

  function onResizeEnd(e: ReactPointerEvent<HTMLDivElement>): void {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch { /* ignore */ }
  }

  return (
    <section
      ref={detailRef}
      className="logcat-detail"
      aria-label={t("Selected log line")}
      style={detailHeight != null ? { height: `${detailHeight}px`, maxHeight: "70%" } : undefined}
    >
      <div
        className="logcat-detail-resizer"
        role="separator"
        aria-orientation="horizontal"
        aria-label={t("Resize details panel")}
        title={t("Resize details panel")}
        onPointerDown={onResizeStart}
        onPointerMove={onResizeMove}
        onPointerUp={onResizeEnd}
        onPointerCancel={onResizeEnd}
      />
      <div className="logcat-detail-head">
        <span className={"logcat-level " + levelClass(line.level)}>{t(LEVEL_LABEL[line.level])}</span>
        <span className="logcat-detail-tag">{line.tag || "—"}</span>
        <span className="logcat-detail-time">{line.time || "—"}</span>
        <button
          type="button"
          className="logcat-icon-btn logcat-detail-close"
          onClick={onClose}
          aria-label={t("Close details")}
          title={t("Close details")}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      {(onFilterTag || onFilterPkg || onFilterPid || onFilterTid) && (
        <div className="logcat-detail-meta">
          {onFilterTag && (
            <button type="button" onClick={onFilterTag} title={t("Filter by this tag")}>
              tag: {line.tag}
            </button>
          )}
          {onFilterPkg && (
            <button type="button" onClick={onFilterPkg} title={t("Filter by this package")}>
              pkg: {line.pkg}
            </button>
          )}
          {onFilterPid && (
            <button type="button" onClick={onFilterPid} title={t("Filter by this process")}>
              pid: {line.pid}
            </button>
          )}
          {onFilterTid && (
            <button type="button" onClick={onFilterTid} title={t("Filter by this thread")}>
              tid: {line.tid}
            </button>
          )}
        </div>
      )}

      <pre className="logcat-detail-raw">{line.plain}</pre>

      <div className="logcat-detail-actions">
        <button type="button" onClick={onCopyRaw}>
          {copied === "line" ? t("✓ Copied") : t("Copy raw")}
        </button>
        <button type="button" onClick={onCopyMessage}>
          {copied === "message" ? t("✓ Copied") : t("Copy message")}
        </button>
        <button type="button" onClick={onSave}>{t("Save line")}</button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Universe

interface FacetItem {
  value: string;
  count: number;
}

interface ChipUniverse {
  total: number;
  tags: FacetItem[];
  pids: FacetItem[];
  tids: FacetItem[];
  pkgs: FacetItem[];
  levelCounts: Record<LogLine["level"], number>;
}

function deriveUniverse(lines: LogLine[]): ChipUniverse {
  const tagCounts = new Map<string, number>();
  const pidCounts = new Map<string, number>();
  const tidCounts = new Map<string, number>();
  const pkgCounts = new Map<string, number>();
  const levelCounts: Record<LogLine["level"], number> = {
    V: 0, D: 0, I: 0, W: 0, E: 0, F: 0, "?": 0,
  };
  let total = 0;
  for (const l of lines) {
    total++;
    levelCounts[l.level]++;
    if (l.tag) tagCounts.set(l.tag, (tagCounts.get(l.tag) ?? 0) + 1);
    if (l.pid) pidCounts.set(l.pid, (pidCounts.get(l.pid) ?? 0) + 1);
    if (l.tid) tidCounts.set(l.tid, (tidCounts.get(l.tid) ?? 0) + 1);
    if (l.pkg) pkgCounts.set(l.pkg, (pkgCounts.get(l.pkg) ?? 0) + 1);
  }
  const top = (m: Map<string, number>, n: number): FacetItem[] =>
    [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([value, count]) => ({ value, count }));
  return {
    total,
    tags: top(tagCounts, 30),
    pids: top(pidCounts, 12),
    tids: top(tidCounts, 12),
    pkgs: top(pkgCounts, 12),
    levelCounts,
  };
}
