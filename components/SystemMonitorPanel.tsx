"use client";

// ── SystemMonitorPanel ──────────────────────────────────────────────────────
//
// Live device resource monitor — similar to GNOME System Monitor.
//
// Two tabs:
//   • General  — per-core CPU usage bars (sampled twice to compute busy %)
//                and memory water level with available/buffers/cached/swap.
//   • Processes — sortable table of every running process with CPU% /
//                  MEM% / RSS. Auto-refreshes on a configurable interval.
//
// All data comes from /proc/stat, /proc/meminfo, and `ps -A`. We sample
// the device every `intervalMs` (default 2 s) and re-render. CPU% needs
// two consecutive samples so the first tick shows "—".

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getAdbClient,
  type AdbSession,
  type CpuStats,
  type MemoryInfo,
  type ProcessInfo,
  type NetCounters,
  type NetRates,
  type DiskCounters,
  type DiskRates,
  type PowerSource,
  type PowerSample,
  computeCpuPercents,
  computeNetworkRates,
  computeDiskRates,
} from "@/lib/adb-client";
import { ChartLegend, StackedAreaChart, coreColor } from "@/components/ResourceChart";

interface Props {
  session: AdbSession;
}

type Tab = "general" | "processes";

/** The metric blocks of the General tab, each of which can be switched off. */
export type MetricKey = "cpu" | "memory" | "network" | "disk" | "power";

const METRIC_KEYS: MetricKey[] = ["cpu", "memory", "network", "disk", "power"];

/** The toolbar checkboxes, in the order they appear. */
const METRICS: { key: MetricKey; label: string }[] = [
  { key: "cpu", label: "CPU" },
  { key: "memory", label: "Memory" },
  { key: "network", label: "Network" },
  { key: "disk", label: "Disk" },
  { key: "power", label: "Power" },
];

/**
 * Which blocks are shown, and whether the memory details are expanded.
 *
 * Persisted, because a layout you set up once should still be there
 * after a reload — and because the General tab is the first thing you
 * look at when something feels slow.
 */
interface MonitorPrefs {
  visible: Record<MetricKey, boolean>;
  memDetails: boolean;
}

const PREFS_KEY = "webadb.online:monitor-prefs";

const DEFAULT_PREFS: MonitorPrefs = {
  visible: { cpu: true, memory: true, network: true, disk: true, power: true },
  memDetails: true,
};

function loadPrefs(): MonitorPrefs {
  // localStorage does not exist while the page is prerendered, so this
  // has to run on the client only.
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<MonitorPrefs>;
    const visible = { ...DEFAULT_PREFS.visible };
    for (const key of METRIC_KEYS) {
      if (typeof parsed.visible?.[key] === "boolean") {
        visible[key] = parsed.visible[key];
      }
    }
    return {
      visible,
      memDetails:
        typeof parsed.memDetails === "boolean"
          ? parsed.memDetails
          : DEFAULT_PREFS.memDetails,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: MonitorPrefs) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // A full or blocked storage must not break the monitor.
  }
}
type ProcSort = "cpu" | "mem" | "rss" | "pid" | "name";

const INTERVAL_OPTIONS = [
  { ms: 1000, label: "1 s" },
  { ms: 2000, label: "2 s" },
  { ms: 5000, label: "5 s" },
] as const;

/**
 * Every chart spans the same window of time. A fixed window is what
 * makes the x axis comparable between the charts: a chart that has only
 * been running for 20 s used to stretch those 20 s across the whole
 * width and label the left edge with the *history's* length, so the
 * same "now" line meant different things on different charts.
 */
const WINDOW_SEC = 100;

/**
 * One tick's readings, kept for the export.
 *
 * The charts only hold `WINDOW_SEC` of history — enough to draw, not
 * enough to hand someone. This log keeps every tick since the panel
 * opened, so an export can cover the whole session.
 */
interface LogSample {
  /** Epoch milliseconds. */
  t: number;
  /** Per-core percentages, or null on the first tick (nothing to diff). */
  cpu: number[] | null;
  cpuTotal: number | null;
  mem: MemoryInfo | null;
  net: { rxRate: number; txRate: number } | null;
  disk: { readRate: number; writeRate: number } | null;
  powerMw: number | null;
}

/**
 * How many ticks the log holds. At 1 s that is 10 hours; the charts only
 * ever look at the last 100 s, so this exists purely for the export.
 */
const LOG_MAX = 36_000;

/** Which dimensions the export dialog can include. */
type ExportDim = "cpu" | "memory" | "network" | "disk" | "power";

const EXPORT_DIMS: { key: ExportDim; label: string; hint: string }[] = [
  { key: "cpu", label: "CPU", hint: "Total, plus one column per core" },
  { key: "memory", label: "Memory", hint: "Used, available, free, buffers, cached, dirty, swap" },
  { key: "network", label: "Network", hint: "Bytes per second, both directions" },
  { key: "disk", label: "Disk", hint: "Bytes per second read and written" },
  { key: "power", label: "Power", hint: "Milliwatts, where the device reports it" },
];

/** The x-axis captions for a `WINDOW_SEC` window. */
const WINDOW_LABELS = [
  `${WINDOW_SEC}s ago`,
  `${Math.round(WINDOW_SEC / 2)}s ago`,
  "now",
];

/**
 * How many samples the charts keep — enough to fill the window at the
 * fastest interval (1 s needs 100), plus a little slack.
 */
const HISTORY_MAX = 110;

/** One memory reading, split the way GNOME splits it. All values in KiB. */
interface MemSample {
  /** In use by apps — `total - available`. */
  apps: number;
  /** Buffers + cached. */
  cache: number;
  /** Whatever is left of `available`. */
  free: number;
  /** Swap in use. */
  swap: number;
}

function memSample(m: MemoryInfo): MemSample {
  const used = Math.max(0, m.total - m.available);
  // `available` already counts the reclaimable cache on modern kernels, so
  // the cache slice has to be clamped to it or the parts would not add up.
  const cache = Math.max(0, Math.min(m.buffers + m.cached, m.available));
  const free = Math.max(0, m.available - cache);
  return { apps: used, cache, free, swap: Math.max(0, m.swapTotal - m.swapFree) };
}

/** Append to a fixed-length ring buffer of samples. */
function push<T>(buf: T[], sample: T, max = HISTORY_MAX): T[] {
  const next = buf.length >= max ? buf.slice(buf.length - max + 1) : buf.slice();
  next.push(sample);
  return next;
}

// ── Formatters ──────────────────────────────────────────────────────────────

function fmtBytes(kib: number): string {
  if (kib < 1024) return `${kib} KiB`;
  if (kib < 1024 * 1024) return `${(kib / 1024).toFixed(1)} MiB`;
  return `${(kib / 1024 / 1024).toFixed(2)} GiB`;
}

function fmtPercent(v: number | null): string {
  return v === null ? "—" : `${v.toFixed(1)}%`;
}

/**
 * Axis formatter for the memory chart. Picks one unit for the whole axis
 * from the maximum, so the labels read "0 GiB … 8.00 GiB" instead of
 * mixing "0 KiB" with "8.00 GiB".
 */
function fmtMemAxis(maxKib: number): (v: number) => string {
  const gib = maxKib >= 1024 * 1024;
  const mib = !gib && maxKib >= 1024;
  const div = gib ? 1024 * 1024 : mib ? 1024 : 1;
  const unit = gib ? "GiB" : mib ? "MiB" : "KiB";
  return (v: number) => `${(v / div).toFixed(gib || mib ? 2 : 0)} ${unit}`;
}

/** Throughput, in bytes per second. */
function fmtRate(bytesPerSec: number): string {
  if (bytesPerSec < 1024) return `${Math.round(bytesPerSec)} B/s`;
  if (bytesPerSec < 1024 * 1024) return `${(bytesPerSec / 1024).toFixed(1)} KB/s`;
  if (bytesPerSec < 1024 * 1024 * 1024) {
    return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
  }
  return `${(bytesPerSec / (1024 * 1024 * 1024)).toFixed(2)} GB/s`;
}

/**
 * Round a peak up to a readable axis maximum (1, 2, 5 or 10 × a power of
 * ten). Throughput charts rescale themselves, so the axis has to land on
 * round numbers or the labels read "0.37 MB/s".
 */
function niceMax(values: number[]): number {
  const peak = Math.max(0, ...values);
  if (peak <= 0) return 1;
  const exp = Math.floor(Math.log10(peak));
  const base = 10 ** exp;
  const f = peak / base;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * base;
}

/** Normalise a rejection reason into a message. */
function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** Power draw, in milliwatts → "2.14 W" or "480 mW". */
function fmtPower(milliwatts: number): string {
  const w = milliwatts / 1000;
  if (w >= 1) return `${w.toFixed(2)} W`;
  if (w >= 0.01) return `${Math.round(w * 1000)} mW`;
  return `${(w * 1000).toFixed(0)} mW`;
}

/**
 * A one-line explanation of where the power figure comes from — which
 * supply and which formula — so the number is not a black box.
 *
 * The wording has to be honest about *what* is being measured: the
 * battery measures the whole device, while a powercap zone only covers
 * one power domain (usually the CPU cluster).
 */
function describePowerSource(
  source: PowerSource | null,
  sample: PowerSample | null,
): string {
  if (!source) return "Looking for a power sensor…";

  let how: string;
  let where: string;
  if (source.method === "powercap") {
    const names = (source.zones ?? []).map((z) => z.name);
    const shown =
      names.length > 3
        ? `${names.slice(0, 3).join(", ")} … (${names.length} zones)`
        : names.join(", ");
    how = source.zones?.every((z) => z.maxEnergyRangeUj !== null)
      ? "energy counter"
      : "power_uw";
    where = `powercap ${shown}`;
  } else {
    where = source.supply;
    how =
      source.method === "power_now" || source.method === "power_avg"
        ? source.field ?? source.method
        : source.method === "energy_now"
          ? "energy counter (µWh per second)"
          : source.method === "charge_counter"
            ? "charge counter × voltage"
            : `${source.currentField} × ${source.voltageField}`;
  }

  const readings = [
    sample?.currentMa != null ? `${sample.currentMa.toFixed(0)} mA` : null,
    sample?.voltageMv != null ? `${sample.voltageMv.toFixed(0)} mV` : null,
  ].filter(Boolean);
  const extra = readings.length ? ` (${readings.join(", ")})` : "";
  const scope =
    source.scope === "subsystem"
      ? " — one power domain, not the whole device"
      : "";
  const caveat =
    sample?.status === "Charging"
      ? " — charging, so this is the power into the battery, not the device's own draw"
      : "";
  return `Source: ${where} · ${how}${extra}${scope}${caveat}`;
}

/**
 * Did the device refuse the command? SELinux denies `/proc/diskstats`
 * to the shell UID on some ROMs, and retrying it every two seconds is
 * pointless — the answer will not change.
 */
function isPermissionDenied(msg: string): boolean {
  return /permission denied|operation not permitted|not permitted/i.test(msg);
}

// ── Component ───────────────────────────────────────────────────────────────

export function SystemMonitorPanel({ session }: Props) {
  const [tab, setTab] = useState<Tab>("general");
  const [intervalMs, setIntervalMs] = useState<number>(2000);
  const [paused, setPaused] = useState(false);

  /**
   * Every tick since this device was opened, for the export. A ref
   * because nothing renders from it — the dialog reads it when it opens.
   */
  const logRef = useRef<LogSample[]>([]);
  const [exportOpen, setExportOpen] = useState(false);

  /**
   * Which metric blocks are shown. `null` until the saved prefs have
   * been read — the first render has to match the prerendered HTML, so
   * the defaults are used until then.
   */
  const [prefs, setPrefs] = useState<MonitorPrefs | null>(null);
  useEffect(() => {
    setPrefs(loadPrefs());
  }, []);
  const visible = prefs?.visible ?? DEFAULT_PREFS.visible;
  const memDetails = prefs?.memDetails ?? DEFAULT_PREFS.memDetails;

  function toggleMetric(key: MetricKey, on: boolean) {
    setPrefs((prev) => {
      const base = prev ?? loadPrefs();
      const next: MonitorPrefs = {
        ...base,
        visible: { ...base.visible, [key]: on },
      };
      savePrefs(next);
      return next;
    });
  }

  function toggleMemDetails(on: boolean) {
    setPrefs((prev) => {
      const base = prev ?? loadPrefs();
      const next: MonitorPrefs = { ...base, memDetails: on };
      savePrefs(next);
      return next;
    });
  }

  const [cpu, setCpu] = useState<CpuStats | null>(null);
  const [cpuPct, setCpuPct] = useState<(number | null)[] | null>(null);
  const [mem, setMem] = useState<MemoryInfo | null>(null);
  const [procs, setProcs] = useState<ProcessInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<number>(0);

  /**
   * Optional sources fail on their own without taking the panel down.
   * `/proc/diskstats` in particular is denied by SELinux on some ROMs.
   */
  const [netError, setNetError] = useState<string | null>(null);
  const [diskError, setDiskError] = useState<string | null>(null);
  const [powerError, setPowerError] = useState<string | null>(null);
  const [powerNow, setPowerNow] = useState<PowerSample | null>(null);
  const [powerSource, setPowerSource] = useState<PowerSource | null>(null);
  const [powerHistory, setPowerHistory] = useState<number[]>([]);

  // ── Chart history ────────────────────────────────────────────────────────
  // One entry per tick. The charts need the *past*, not the present, so
  // these ring buffers are what turns the old bars into curves.
  const [cpuHistory, setCpuHistory] = useState<number[][]>([]);
  const [memHistory, setMemHistory] = useState<MemSample[]>([]);
  const [netHistory, setNetHistory] = useState<NetRates[]>([]);
  const [diskHistory, setDiskHistory] = useState<DiskRates[]>([]);
  const [netNow, setNetNow] = useState<NetRates | null>(null);
  const [diskNow, setDiskNow] = useState<DiskRates | null>(null);

  // A new device means the old history describes a different machine.
  useEffect(() => {
    setCpuHistory([]);
    setMemHistory([]);
    setNetHistory([]);
    setDiskHistory([]);
    setPowerHistory([]);
    setPowerNow(null);
    setPowerSource(null);
    setPowerError(null);
    prevCpuRef.current = null;
    prevNetRef.current = null;
    prevDiskRef.current = null;
    // The new device may expose its power a different way — probe again.
    powerProbeRef.current = null;
    // The log describes the previous device; it must not end up in this
    // device's export.
    logRef.current = [];
  }, [session]);

  /**
   * Changing the poll interval changes the spacing between samples, so
   * the samples already collected no longer line up with the charts' x
   * axis. Start the history over rather than draw a curve whose points
   * sit at made-up times.
   */
  useEffect(() => {
    setCpuHistory([]);
    setMemHistory([]);
    setNetHistory([]);
    setDiskHistory([]);
    setPowerHistory([]);
    prevAtRef.current = 0;
  }, [intervalMs]);

  // ── Tick: fetch cpu, mem, procs in parallel ──────────────────────────────
  const prevCpuRef = useRef<CpuStats | null>(null);
  const prevNetRef = useRef<NetCounters | null>(null);
  const prevDiskRef = useRef<DiskCounters | null>(null);
  const prevAtRef = useRef<number>(0);
  /** Set once a source is denied by the device, so we stop asking for it. */
  const netBlockedRef = useRef(false);
  const diskBlockedRef = useRef(false);
  /**
   * The power source found by the one-off probe. `null` means "not
   * probed yet"; once probed, the same source is read every tick so we
   * never pay for the full enumeration again.
   */
  const powerProbeRef = useRef<{ source: PowerSource | null } | null>(null);

  const tick = useCallback(async () => {
    const client = getAdbClient();
    const now = Date.now();

    // Everything is fetched in parallel, but the sources are settled
    // separately: a denied `/proc/diskstats` must not stop the CPU and
    // memory charts from updating.
    const [coreRes, netRes, diskRes, powerRes] = await Promise.allSettled([
      Promise.all([
        client.getCpuStats(),
        client.getMemoryInfo(),
        client.getProcessList(),
      ]),
      netBlockedRef.current ? Promise.resolve(null) : client.getNetworkCounters(),
      diskBlockedRef.current ? Promise.resolve(null) : client.getDiskCounters(),
      // Probe once, then keep reading whatever worked.
      (async () => {
        if (!powerProbeRef.current) {
          const source = await client.probePowerSource();
          powerProbeRef.current = { source };
          setPowerSource(source);
          if (!source) {
            setPowerError("no readable power sensor on this device");
            return null;
          }
        }
        const source = powerProbeRef.current.source;
        if (!source) return null;
        return client.readPower(source);
      })(),
    ]);

    // ── Core sources: if these fail the panel really is broken ─────────────
    if (coreRes.status === "rejected") {
      setError(
        coreRes.reason instanceof Error
          ? coreRes.reason.message
          : String(coreRes.reason),
      );
      return;
    }
    const [nextCpu, nextMem, nextProcs] = coreRes.value;
    const pcts = computeCpuPercents(prevCpuRef.current, nextCpu);
    prevCpuRef.current = nextCpu;
    setCpu(nextCpu);
    setCpuPct(pcts);
    setMem(nextMem);
    setProcs(nextProcs);
    setLastUpdate(Date.now());
    setError(null);

    // Throughput needs the wall-clock gap between the two samples.
    const dtSec = prevAtRef.current ? (now - prevAtRef.current) / 1000 : 0;
    prevAtRef.current = now;

    // Kept out here so the log below can pick them up.
    let netSample: { rxRate: number; txRate: number } | null = null;
    let diskSample: { readRate: number; writeRate: number } | null = null;

    // ── Optional sources: each one fails on its own ───────────────────────
    if (netRes.status === "fulfilled" && netRes.value) {
      setNetError(null);
      const net = computeNetworkRates(prevNetRef.current, netRes.value, dtSec);
      prevNetRef.current = netRes.value;
      setNetNow(net);
      if (dtSec > 0) netSample = net;
      // The first tick has no previous sample, so there is no rate yet —
      // pushing a zero would draw a false dip at the left edge.
      if (dtSec > 0) setNetHistory((prev) => push(prev, net));
    } else if (netRes.status === "rejected") {
      const msg = errText(netRes.reason);
      setNetError(msg);
      if (isPermissionDenied(msg)) netBlockedRef.current = true;
    }

    if (diskRes.status === "fulfilled" && diskRes.value) {
      setDiskError(null);
      const disk = computeDiskRates(prevDiskRef.current, diskRes.value, dtSec);
      prevDiskRef.current = diskRes.value;
      setDiskNow(disk);
      if (dtSec > 0) diskSample = disk;
      if (dtSec > 0) setDiskHistory((prev) => push(prev, disk));
    } else if (diskRes.status === "rejected") {
      const msg = errText(diskRes.reason);
      setDiskError(msg);
      if (isPermissionDenied(msg)) diskBlockedRef.current = true;
    }

    // ── Power: optional, like the network and disk ────────────────────────
    if (powerRes.status === "fulfilled" && powerRes.value) {
      setPowerError(null);
      setPowerNow(powerRes.value);
      setPowerHistory((prev) => push(prev, powerRes.value!.milliwatts));
    } else if (powerRes.status === "rejected") {
      setPowerError(errText(powerRes.reason));
    }

    // The very first tick has no previous sample to diff against, so
    // every percentage is null — there is nothing to plot yet.
    if (pcts.some((v) => v !== null)) {
      const row = pcts.map((v) => v ?? 0);
      setCpuHistory((prev) => push(prev, row));
      setMemHistory((prev) => push(prev, memSample(nextMem)));

      // The chart buffer is a window; the log is the whole session.
      const log = logRef.current;
      log.push({
        t: now,
        cpu: row,
        cpuTotal: row.reduce((a, b) => a + b, 0) / Math.max(1, row.length),
        mem: nextMem,
        net: netSample,
        disk: diskSample,
        powerMw:
          powerRes.status === "fulfilled" && powerRes.value
            ? powerRes.value.milliwatts
            : null,
      });
      if (log.length > LOG_MAX) log.shift();
    }
  }, []);

  // ── Refresh interval ─────────────────────────────────────────────────────
  useEffect(() => {
    if (paused) return;
    // Fire one tick immediately so the UI isn't blank for 2 s on first paint.
    void tick();
    const id = window.setInterval(() => { void tick(); }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs, paused, tick]);

  // ── Process table sort + search ──────────────────────────────────────────
  const [procSort, setProcSort] = useState<ProcSort>("cpu");
  const [procSearch, setProcSearch] = useState("");

  const sortedProcs = useMemo(() => {
    const needle = procSearch.trim().toLowerCase();
    const filtered = needle
      ? procs.filter((p) =>
          p.name.toLowerCase().includes(needle)
          || p.user.toLowerCase().includes(needle)
          || String(p.pid).includes(needle),
        )
      : procs;
    const arr = [...filtered];
    arr.sort((a, b) => {
      switch (procSort) {
        case "cpu": return b.cpuPercent - a.cpuPercent;
        case "mem": return b.memPercent - a.memPercent;
        case "rss": return (b.rssKb ?? -1) - (a.rssKb ?? -1);
        case "pid": return a.pid - b.pid;
        case "name": return a.name.localeCompare(b.name);
      }
    });
    return arr;
  }, [procs, procSort, procSearch]);

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="monitor">
      <header className="monitor-tabs">
        <div className="monitor-tab-list" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "general"}
            className={`monitor-tab${tab === "general" ? " is-active" : ""}`}
            onClick={() => setTab("general")}
          >
            General
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "processes"}
            className={`monitor-tab${tab === "processes" ? " is-active" : ""}`}
            onClick={() => setTab("processes")}
          >
            Processes ({procs.length})
          </button>
        </div>
        <div className="monitor-toolbar">
          {/* Which blocks are shown. Checking one shows it below. */}
          <div
            className="monitor-metrics"
            role="group"
            aria-label="Metrics shown"
            hidden={tab !== "general"}
          >
            {METRICS.map((m) => (
              <label
                key={m.key}
                className="monitor-metric"
                title={visible[m.key] ? `Hide ${m.label}` : `Show ${m.label}`}
              >
                <input
                  type="checkbox"
                  checked={visible[m.key]}
                  onChange={(e) => toggleMetric(m.key, e.target.checked)}
                />
                {m.label}
              </label>
            ))}
          </div>
          <span className="monitor-toolbar-sep" aria-hidden="true" />
          <select
            value={intervalMs}
            onChange={(e) => setIntervalMs(Number(e.target.value))}
            aria-label="Refresh interval"
          >
            {INTERVAL_OPTIONS.map((o) => (
              <option key={o.ms} value={o.ms}>
                {o.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            title={paused ? "Resume polling" : "Pause polling"}
          >
            {paused ? "▶" : "❚❚"}
          </button>
          <button
            type="button"
            onClick={() => void tick()}
            title="Refresh now"
          >
            ↻
          </button>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            title="Export the recorded data as a file"
            hidden={tab !== "general"}
          >
            Export
          </button>
          <span className="monitor-stamp" title={lastUpdate ? new Date(lastUpdate).toLocaleTimeString() : "—"}>
            {lastUpdate ? `${Math.max(0, Math.round((Date.now() - lastUpdate) / 1000))}s ago` : "—"}
          </span>
        </div>
      </header>

      {error && (
        <div className="banner error" style={{ margin: "0 0 8px" }}>
          {error}
        </div>
      )}

      {tab === "general" && (
        <GeneralTab
          cpu={cpu}
          cpuPct={cpuPct}
          mem={mem}
          cpuHistory={cpuHistory}
          memHistory={memHistory}
          netHistory={netHistory}
          diskHistory={diskHistory}
          netNow={netNow}
          diskNow={diskNow}
          netError={netError}
          diskError={diskError}
          powerHistory={powerHistory}
          powerNow={powerNow}
          powerSource={powerSource}
          powerError={powerError}
          intervalMs={intervalMs}
          visible={visible}
          memDetails={memDetails}
          onToggleMetric={toggleMetric}
          onToggleMemDetails={toggleMemDetails}
        />
      )}
      {exportOpen && (
        <ExportDialog log={logRef.current} onClose={() => setExportOpen(false)} />
      )}
      {tab === "processes" && (
        <ProcessesTab
          procs={sortedProcs}
          sort={procSort}
          onSortChange={setProcSort}
          search={procSearch}
          onSearchChange={setProcSearch}
        />
      )}
    </div>
  );
}

// ── One metric block ────────────────────────────────────────────────────────

/**
 * A metric block. Which blocks are shown is decided by the checkboxes in
 * the toolbar above, so a block that is switched off is not rendered at
 * all.
 */
function MonitorSection({
  title,
  summary,
  children,
}: {
  title: string;
  summary?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="monitor-section">
      <div className="monitor-section-head">
        <h3>{title}</h3>
        {summary}
      </div>
      {children}
    </section>
  );
}

// ── General tab ─────────────────────────────────────────────────────────────

interface GeneralTabProps {
  cpu: CpuStats | null;
  cpuPct: (number | null)[] | null;
  mem: MemoryInfo | null;
  cpuHistory: number[][];
  memHistory: MemSample[];
  netHistory: NetRates[];
  diskHistory: DiskRates[];
  netNow: NetRates | null;
  diskNow: DiskRates | null;
  netError: string | null;
  diskError: string | null;
  powerHistory: number[];
  powerNow: PowerSample | null;
  powerSource: PowerSource | null;
  powerError: string | null;
  intervalMs: number;
  /** Which metric blocks are shown. */
  visible: Record<MetricKey, boolean>;
  /** Whether the memory block's detail list is expanded. */
  memDetails: boolean;
  onToggleMetric: (key: MetricKey, on: boolean) => void;
  onToggleMemDetails: (on: boolean) => void;
}

/** GNOME's memory colours: apps blue, cache green, free grey. */
const MEM_COLORS = { apps: "#3584e4", cache: "#33d17a", free: "#c0c4cc" };
/** Network: download blue, upload green — the GNOME Resources pairing. */
const NET_COLORS = { rx: "#3584e4", tx: "#33d17a" };
/** Disk: read blue, write orange, so the two directions read apart. */
const DISK_COLORS = { read: "#1c71d8", write: "#ff7800" };
/** Power: GNOME yellow — it reads as energy without clashing. */
const POWER_COLOR = "#f6d32d";

function GeneralTab({
  cpu,
  cpuPct,
  mem,
  cpuHistory,
  memHistory,
  netHistory,
  diskHistory,
  netNow,
  diskNow,
  netError,
  diskError,
  powerHistory,
  powerNow,
  powerSource,
  powerError,
  intervalMs,
  visible,
  memDetails,
  onToggleMetric,
  onToggleMemDetails,
}: GeneralTabProps) {
  const [cpuMode, setCpuMode] = useState<"all" | "total">("all");
  /** Index of the core the chart is zoomed into, or null for all of them. */
  const [focusCore, setFocusCore] = useState<number | null>(null);

  const cores = cpu?.perCpu ?? [];
  const coreCount = cores.length;

  // ── CPU series ───────────────────────────────────────────────────────────
  // "All CPUs" stacks one band per core (GNOME's Resources default).
  // "Total" collapses them into a single band. Clicking a core in the
  // legend zooms into just that one — with eight cores the stacked bands
  // are thin, and this is how GNOME lets you actually read one of them.
  const cpuSeries = useMemo(() => {
    if (!coreCount) return [];
    if (cpuMode === "total") {
      const totals = cpuHistory.map((row) =>
        row.reduce((a, b) => a + b, 0) / Math.max(1, row.length),
      );
      return [
        {
          key: "total",
          label: "CPU",
          color: "#3584e4",
          values: totals,
        },
      ];
    }
    if (focusCore !== null && focusCore < coreCount) {
      return [
        {
          key: cores[focusCore].label,
          label: `CPU${focusCore + 1}`,
          color: coreColor(focusCore),
          values: cpuHistory.map((row) => row[focusCore] ?? 0),
        },
      ];
    }
    return cores.map((core, i) => ({
      key: core.label,
      label: `CPU${i + 1}`,
      color: coreColor(i),
      values: cpuHistory.map((row) => row[i] ?? 0),
    }));
  }, [cpuHistory, coreCount, cpuMode, cores, focusCore]);

  const legendItems = useMemo(() => {
    if (cpuMode === "total") return [];
    return cores.map((core, i) => ({
      label: `CPU${i + 1}`,
      color: coreColor(i),
      value: fmtPercent(cpuPct?.[i] ?? null),
      active: focusCore === i,
    }));
  }, [cores, cpuPct, cpuMode, focusCore]);

  // ── Memory series ────────────────────────────────────────────────────────
  const memSeries = useMemo(
    () => [
      {
        key: "apps",
        label: "Applications",
        color: MEM_COLORS.apps,
        values: memHistory.map((s) => s.apps),
      },
      {
        key: "cache",
        label: "Cache",
        color: MEM_COLORS.cache,
        values: memHistory.map((s) => s.cache),
      },
      {
        key: "free",
        label: "Free",
        color: MEM_COLORS.free,
        values: memHistory.map((s) => s.free),
      },
    ],
    [memHistory],
  );

  // ── Network series ───────────────────────────────────────────────────────
  const netSeries = useMemo(
    () => [
      {
        key: "rx",
        label: "Downloaded",
        color: NET_COLORS.rx,
        values: netHistory.map((s) => s.rxRate),
      },
      {
        key: "tx",
        label: "Uploaded",
        color: NET_COLORS.tx,
        values: netHistory.map((s) => s.txRate),
      },
    ],
    [netHistory],
  );

  // ── Disk series ──────────────────────────────────────────────────────────
  const diskSeries = useMemo(
    () => [
      {
        key: "read",
        label: "Read",
        color: DISK_COLORS.read,
        values: diskHistory.map((s) => s.readRate),
      },
      {
        key: "write",
        label: "Written",
        color: DISK_COLORS.write,
        values: diskHistory.map((s) => s.writeRate),
      },
    ],
    [diskHistory],
  );

  const memTotal = mem?.total ?? 0;

  // ── Power series ─────────────────────────────────────────────────────────
  // The history is kept in milliwatts; the chart works in watts.
  const powerSeries = useMemo(
    () => [
      {
        key: "power",
        label: "Power",
        color: POWER_COLOR,
        values: powerHistory.map((mw) => mw / 1000),
      },
    ],
    [powerHistory],
  );
  const powerMaxW = niceMax(powerSeries[0].values);
  const fmtPowerAxis = (maxW: number) => (v: number) =>
    maxW >= 1 ? `${v.toFixed(2)} W` : `${Math.round(v * 1000)} mW`;
  const memUsedPct = mem && mem.total > 0
    ? Math.max(0, Math.min(100, ((mem.total - mem.available) / mem.total) * 100))
    : 0;
  const memSwapUsed = mem ? Math.max(0, mem.swapTotal - mem.swapFree) : 0;

  /** Seconds between two samples — the window holds `WINDOW_SEC / this`. */
  const sampleSec = intervalMs / 1000;

  return (
    <div className="monitor-general">
      {/* ── CPU ────────────────────────────────────────────────────────── */}
      {visible.cpu && (
      <MonitorSection
        title={`CPU (${coreCount || "—"})`}
        summary={
          coreCount > 1 ? (
            <div className="monitor-seg" role="group" aria-label="CPU chart mode">
              <button
                type="button"
                className={`monitor-seg-btn${cpuMode === "all" ? " is-active" : ""}`}
                onClick={() => setCpuMode("all")}
                aria-pressed={cpuMode === "all"}
              >
                All CPUs
              </button>
              <button
                type="button"
                className={`monitor-seg-btn${cpuMode === "total" ? " is-active" : ""}`}
                onClick={() => setCpuMode("total")}
                aria-pressed={cpuMode === "total"}
              >
                Total
              </button>
            </div>
          ) : undefined
        }
      >
        {!cpu && <p className="muted">Sampling…</p>}
        {cpu && coreCount === 0 && (
          <p className="muted">No per-core stats available.</p>
        )}

        {coreCount > 0 && (
          <>
            <StackedAreaChart
              series={cpuSeries}
              /* Every core contributes up to 100 %, so the stack has to be
                 scaled by the core count for the top of it to read as the
                 average load. This is what GNOME does. A single focused
                 core is not scaled — it gets the full 0-100 % axis. */
              scale={
                cpuMode === "total" ? 1 : focusCore !== null ? 1 : coreCount
              }
              max={100}
              height={170}
              ticks={[0, 20, 40, 60, 80, 100]}
              formatTick={(v) => `${Math.round(v)} %`}
              xLabels={WINDOW_LABELS}
              windowSec={WINDOW_SEC}
              sampleSec={sampleSec}
              emptyLabel="Waiting for the second sample…"
            />
            {cpuMode === "all" && (
              <ChartLegend
                items={legendItems}
                onSelect={(i) =>
                  setFocusCore((prev) => (prev === i ? null : i))
                }
              />
            )}
            {focusCore !== null && (
              <button
                type="button"
                className="monitor-focus-clear"
                onClick={() => setFocusCore(null)}
              >
                Show all CPUs
              </button>
            )}
          </>
        )}
      </MonitorSection>
      )}

      {/* ── Memory ─────────────────────────────────────────────────────── */}
      {visible.memory && (
      <MonitorSection
        title="Memory and Swap"
        summary={
          mem ? (
            <span className="monitor-mem-header">
              <strong>{fmtBytes(mem.total - mem.available)}</strong>
              <span className="muted"> / {fmtBytes(mem.total)} used</span>
              <span className="muted"> ({memUsedPct.toFixed(1)}%)</span>
            </span>
          ) : undefined
        }
      >
        {!mem ? (
          <p className="muted">Sampling…</p>
        ) : (
          <>
            <StackedAreaChart
              series={memSeries}
              max={memTotal || 1}
              height={150}
              ticks={[0, 0.25, 0.5, 0.75, 1].map((f) => f * (memTotal || 1))}
              formatTick={fmtMemAxis(memTotal)}
              xLabels={WINDOW_LABELS}
              windowSec={WINDOW_SEC}
              sampleSec={sampleSec}
              emptyLabel="Waiting for the second sample…"
            />
            <ChartLegend
              items={[
                { label: "Applications", color: MEM_COLORS.apps, value: fmtBytes(mem.total - mem.available) },
                { label: "Cache", color: MEM_COLORS.cache, value: fmtBytes(Math.min(mem.buffers + mem.cached, mem.available)) },
                { label: "Free", color: MEM_COLORS.free, value: fmtBytes(mem.available - Math.min(mem.buffers + mem.cached, mem.available)) },
              ]}
            />
            <button
              type="button"
              className="monitor-details-toggle"
              onClick={() => onToggleMemDetails(!memDetails)}
              aria-expanded={memDetails}
            >
              <span className="monitor-details-caret" aria-hidden="true">
                {memDetails ? "▾" : "▸"}
              </span>
              Details
            </button>
            {memDetails && (
            <dl className="monitor-mem-meta">
              <dt>Available</dt>
              <dd>
                {fmtBytes(mem.available)}
                {mem.availableSource === "fallback" && (
                  <span className="muted" title="Older kernel — fallback estimate"> (est.)</span>
                )}
              </dd>
              <dt>Free</dt>
              <dd>{fmtBytes(mem.free)}</dd>
              <dt>Buffers</dt>
              <dd>{fmtBytes(mem.buffers)}</dd>
              <dt>Cached</dt>
              <dd>{fmtBytes(mem.cached)}</dd>
              <dt>Dirty</dt>
              <dd>{fmtBytes(mem.dirty)}</dd>
              <dt>Swap</dt>
              <dd>
                {fmtBytes(memSwapUsed)} / {fmtBytes(mem.swapTotal)}
              </dd>
            </dl>
            )}
          </>
        )}
      </MonitorSection>
      )}

      {/* ── Network ───────────────────────────────────────────────────── */}
      {visible.network && (
      <MonitorSection
        title="Network"
        summary={
          netNow && !netError ? (
            <span className="muted">
              ↓ {fmtRate(netNow.rxRate)} · ↑ {fmtRate(netNow.txRate)}
            </span>
          ) : undefined
        }
      >
        {netError ? (
          <p className="muted monitor-source-unavailable">
            Not available on this device — the network counters are not readable.
          </p>
        ) : (
          <>
            <StackedAreaChart
              series={netSeries}
              max={niceMax(netHistory.flatMap((s) => [s.rxRate, s.txRate]))}
              height={130}
              ticks={[0, 0.25, 0.5, 0.75, 1].map((f) => f * niceMax(netHistory.flatMap((s) => [s.rxRate, s.txRate])))}
              formatTick={fmtRate}
              xLabels={WINDOW_LABELS}
              windowSec={WINDOW_SEC}
              sampleSec={sampleSec}
              emptyLabel="Waiting for the second sample…"
            />
            <ChartLegend
              items={[
                { label: "Downloaded", color: NET_COLORS.rx, value: fmtRate(netNow?.rxRate ?? 0) },
                { label: "Uploaded", color: NET_COLORS.tx, value: fmtRate(netNow?.txRate ?? 0) },
              ]}
            />
          </>
        )}
      </MonitorSection>
      )}

      {/* ── Disk ──────────────────────────────────────────────────────── */}
      {visible.disk && (
      <MonitorSection
        title="Disk"
        summary={
          diskNow && !diskError ? (
            <span className="muted">
              ↓ {fmtRate(diskNow.readRate)} · ↑ {fmtRate(diskNow.writeRate)}
            </span>
          ) : undefined
        }
      >
        {diskError ? (
          <p className="muted monitor-source-unavailable">
            Not available on this device — the disk counters are not readable.
          </p>
        ) : (
          <>
            <StackedAreaChart
              series={diskSeries}
              max={niceMax(diskHistory.flatMap((s) => [s.readRate, s.writeRate]))}
              height={130}
              ticks={[0, 0.25, 0.5, 0.75, 1].map((f) => f * niceMax(diskHistory.flatMap((s) => [s.readRate, s.writeRate])))}
              formatTick={fmtRate}
              xLabels={WINDOW_LABELS}
              windowSec={WINDOW_SEC}
              sampleSec={sampleSec}
              emptyLabel="Waiting for the second sample…"
            />
            <ChartLegend
              items={[
                { label: "Read", color: DISK_COLORS.read, value: fmtRate(diskNow?.readRate ?? 0) },
                { label: "Written", color: DISK_COLORS.write, value: fmtRate(diskNow?.writeRate ?? 0) },
              ]}
            />
          </>
        )}
      </MonitorSection>
      )}

      {/* ── Power ──────────────────────────────────────────────────────── */}
      {visible.power && (
      <MonitorSection
        title="Power"
        summary={
          powerNow && !powerError ? (
            <span className="muted">
              {fmtPower(powerNow.milliwatts)}
              {powerNow.status ? ` · ${powerNow.status}` : ""}
              {powerNow.capacity != null ? ` · ${powerNow.capacity}%` : ""}
            </span>
          ) : undefined
        }
      >
        {powerError ? (
          <p className="muted monitor-source-unavailable">
            Not available on this device — no readable power sensor.
          </p>
        ) : (
          <>
            <StackedAreaChart
              series={powerSeries}
              max={powerMaxW}
              height={130}
              ticks={[0, 0.25, 0.5, 0.75, 1].map((f) => f * powerMaxW)}
              formatTick={fmtPowerAxis(powerMaxW)}
              xLabels={WINDOW_LABELS}
              windowSec={WINDOW_SEC}
              sampleSec={sampleSec}
              emptyLabel="Waiting for the first reading…"
            />
            <ChartLegend
              items={[
                {
                  label: "Power",
                  color: POWER_COLOR,
                  value: powerNow ? fmtPower(powerNow.milliwatts) : "—",
                },
              ]}
            />
            <p className="muted monitor-power-note">
              {describePowerSource(powerSource, powerNow)}
            </p>
          </>
        )}
      </MonitorSection>
      )}
    </div>
  );
}

// ── Processes tab ───────────────────────────────────────────────────────────

interface ProcessesTabProps {
  procs: ProcessInfo[];
  sort: ProcSort;
  onSortChange: (s: ProcSort) => void;
  search: string;
  onSearchChange: (s: string) => void;
}

function ProcessesTab({ procs, sort, onSortChange, search, onSearchChange }: ProcessesTabProps) {
  return (
    <div className="monitor-procs">
      <div className="monitor-procs-toolbar">
        <input
          type="search"
          placeholder="Filter by name, user, or PID…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <span className="muted">
          {procs.length} process{procs.length === 1 ? "" : "es"}
        </span>
      </div>
      <div className="monitor-procs-table-wrap">
        <table className="monitor-procs-table">
          <thead>
            <tr>
              <SortHeader field="pid" current={sort} onClick={onSortChange} align="right">PID</SortHeader>
              <SortHeader field="name" current={sort} onClick={onSortChange}>Name</SortHeader>
              <SortHeader field="name" current={sort} onClick={onSortChange}>User</SortHeader>
              <SortHeader field="cpu" current={sort} onClick={onSortChange} align="right">CPU %</SortHeader>
              <SortHeader field="mem" current={sort} onClick={onSortChange} align="right">MEM %</SortHeader>
              <SortHeader field="rss" current={sort} onClick={onSortChange} align="right">RSS</SortHeader>
            </tr>
          </thead>
          <tbody>
            {procs.map((p) => (
              <tr key={p.pid}>
                <td className="num">{p.pid}</td>
                <td className="name" title={p.name}>{p.name}</td>
                <td className="user">{p.user}</td>
                <td className="num">
                  <Bar value={p.cpuPercent} />
                  <span className="monitor-pct">{p.cpuPercent.toFixed(1)}%</span>
                </td>
                <td className="num">
                  <Bar value={p.memPercent} />
                  <span className="monitor-pct">{p.memPercent.toFixed(1)}%</span>
                </td>
                <td className="num">{p.rssKb === null ? "—" : fmtBytes(p.rssKb)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SortHeader({
  field, current, onClick, align, children,
}: {
  field: ProcSort;
  current: ProcSort;
  onClick: (s: ProcSort) => void;
  align?: "left" | "right";
  children: React.ReactNode;
}) {
  const active = field === current;
  return (
    <th
      className={`${align === "right" ? "right" : ""}${active ? " is-active" : ""}`}
      onClick={() => onClick(field)}
      role="button"
      aria-sort={active ? "ascending" : "none"}
    >
      {children}{active && <span className="sort-arrow"> ↓</span>}
    </th>
  );
}

function Bar({ value }: { value: number }) {
  // Clamp to 0-100 for the bar fill; display label uses the raw value.
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="monitor-row-bar">
      <div
        className="monitor-row-bar-fill"
        style={{ width: `${v}%` }}
        data-level={v >= 80 ? "high" : v >= 50 ? "mid" : "low"}
      />
    </div>
  );
}

// ── Export ──────────────────────────────────────────────────────────────────

/** A number for a CSV cell: empty when there is no reading, never `NaN`. */
function cell(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "";
  return v.toFixed(digits);
}

function csvCell(s: string): string {
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** One decimal place — a percentage with 16 digits helps nobody. */
function round1(v: number | null): number | null {
  if (v === null || !Number.isFinite(v)) return null;
  return Math.round(v * 10) / 10;
}

/** "3m 24s", "1h 12m" — the session length as a person reads it. */
function fmtDuration(sec: number): string {
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  if (m < 60) return s ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function fileStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}` +
    `-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
  );
}

function downloadText(name: string, text: string, mime: string) {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // The click reads the blob asynchronously; revoking straight away can
  // cancel the download in some browsers.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * One row per tick, one column per reading — the shape a spreadsheet
 * wants. Columns for the dimensions that were not chosen are left out
 * entirely rather than filled with blanks.
 */
function buildCsv(samples: LogSample[], dims: Set<ExportDim>): string {
  const cores = samples.reduce((m, s) => Math.max(m, s.cpu?.length ?? 0), 0);
  const header = ["timestamp_iso", "timestamp_ms", "elapsed_s"];
  if (dims.has("cpu")) {
    header.push("cpu_total_pct");
    for (let i = 0; i < cores; i++) header.push(`cpu${i}_pct`);
  }
  if (dims.has("memory")) {
    header.push(
      "mem_total_kb", "mem_used_kb", "mem_available_kb", "mem_free_kb",
      "mem_buffers_kb", "mem_cached_kb", "mem_dirty_kb",
      "swap_total_kb", "swap_used_kb",
    );
  }
  if (dims.has("network")) header.push("net_rx_bps", "net_tx_bps");
  if (dims.has("disk")) header.push("disk_read_bps", "disk_write_bps");
  if (dims.has("power")) header.push("power_mw");

  const first = samples[0].t;
  const rows = samples.map((s) => {
    const row: string[] = [
      new Date(s.t).toISOString(),
      String(s.t),
      cell((s.t - first) / 1000),
    ];
    if (dims.has("cpu")) {
      row.push(cell(s.cpuTotal));
      for (let i = 0; i < cores; i++) row.push(cell(s.cpu?.[i] ?? null));
    }
    if (dims.has("memory")) {
      const m = s.mem;
      row.push(
        cell(m?.total, 0),
        cell(m ? m.total - m.available : null, 0),
        cell(m?.available, 0),
        cell(m?.free, 0),
        cell(m?.buffers, 0),
        cell(m?.cached, 0),
        cell(m?.dirty, 0),
        cell(m?.swapTotal, 0),
        cell(m ? Math.max(0, m.swapTotal - m.swapFree) : null, 0),
      );
    }
    if (dims.has("network")) {
      row.push(cell(s.net?.rxRate, 0), cell(s.net?.txRate, 0));
    }
    if (dims.has("disk")) {
      row.push(cell(s.disk?.readRate, 0), cell(s.disk?.writeRate, 0));
    }
    if (dims.has("power")) row.push(cell(s.powerMw, 0));
    return row.map(csvCell).join(",");
  });
  return [header.map(csvCell).join(","), ...rows].join("\n") + "\n";
}

/** The same rows, nested — easier to feed to something that is not a
 *  spreadsheet. A missing reading is `null`, not zero. */
function buildJson(samples: LogSample[], dims: Set<ExportDim>): string {
  const first = samples[0].t;
  const out = samples.map((s) => {
    const o: Record<string, unknown> = {
      timestamp: new Date(s.t).toISOString(),
      elapsed_s: Math.round((s.t - first) / 100) / 10,
    };
    if (dims.has("cpu")) {
      o.cpu = s.cpu
        ? { total_pct: round1(s.cpuTotal), cores_pct: s.cpu.map(round1) }
        : null;
    }
    if (dims.has("memory")) {
      o.memory = s.mem
        ? {
            total_kb: s.mem.total,
            used_kb: s.mem.total - s.mem.available,
            available_kb: s.mem.available,
            free_kb: s.mem.free,
            buffers_kb: s.mem.buffers,
            cached_kb: s.mem.cached,
            dirty_kb: s.mem.dirty,
            swap_total_kb: s.mem.swapTotal,
            swap_used_kb: Math.max(0, s.mem.swapTotal - s.mem.swapFree),
          }
        : null;
    }
    if (dims.has("network")) {
      o.network = s.net ? { rx_bps: s.net.rxRate, tx_bps: s.net.txRate } : null;
    }
    if (dims.has("disk")) {
      o.disk = s.disk ? { read_bps: s.disk.readRate, write_bps: s.disk.writeRate } : null;
    }
    if (dims.has("power")) o.power_mw = s.powerMw;
    return o;
  });
  return JSON.stringify(out, null, 2);
}

/**
 * The export sheet: which dimensions, how far back, and in what shape.
 *
 * The range defaults to the whole session — that is what people mean by
 * "export what you have recorded" — and the shorter spans exist so a
 * long session can be sliced without editing the file afterwards.
 */
function ExportDialog({ log, onClose }: { log: LogSample[]; onClose: () => void }) {
  const [dims, setDims] = useState<Record<ExportDim, boolean>>({
    cpu: true,
    memory: true,
    network: true,
    disk: true,
    power: true,
  });
  const [range, setRange] = useState<string>("all");
  const [format, setFormat] = useState<"csv" | "json">("csv");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const first = log.length ? log[0].t : 0;
  const last = log.length ? log[log.length - 1].t : 0;
  const spanSec = first ? Math.max(0, (last - first) / 1000) : 0;
  const picked =
    range === "all"
      ? log
      : log.filter((s) => s.t >= last - Number(range) * 1000);
  const pickedSec = picked.length ? (picked[picked.length - 1].t - picked[0].t) / 1000 : 0;
  const anyDim = EXPORT_DIMS.some((d) => dims[d.key]);
  const canExport = picked.length > 0 && anyDim;

  function doExport() {
    const set = new Set(
      EXPORT_DIMS.filter((d) => dims[d.key]).map((d) => d.key),
    );
    const isCsv = format === "csv";
    const text = isCsv ? buildCsv(picked, set) : buildJson(picked, set);
    downloadText(
      `system-monitor-${fileStamp()}.${isCsv ? "csv" : "json"}`,
      text,
      isCsv ? "text/csv" : "application/json",
    );
    onClose();
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sm-export-title"
      onClick={onClose}
    >
      <div className="modal-window sm-export" onClick={(e) => e.stopPropagation()}>
        <div className="modal-titlebar">
          <span className="modal-title-icon" aria-hidden="true">⤓</span>
          <span id="sm-export-title" className="modal-title">
            Export recorded data
          </span>
          <button
            type="button"
            className="window-ctrl window-ctrl-close modal-close"
            onClick={onClose}
            aria-label="Close"
          />
        </div>

        <div className="modal-body">
          <p className="sm-export-lede">
            {log.length === 0 ? (
              <>Nothing has been recorded yet — the first sample arrives on
              the next refresh.</>
            ) : (
              <>
                Recording since{" "}
                <strong>{new Date(first).toLocaleTimeString()}</strong> —{" "}
                {fmtDuration(spanSec)}, {log.length} sample
                {log.length === 1 ? "" : "s"}.
              </>
            )}
          </p>

          <div className="sm-export-group">
            <div className="sm-export-group-title">Dimensions</div>
            {EXPORT_DIMS.map((d) => (
              <label key={d.key} className="sm-export-dim">
                <input
                  type="checkbox"
                  checked={dims[d.key]}
                  onChange={(e) =>
                    setDims((prev) => ({ ...prev, [d.key]: e.target.checked }))
                  }
                />
                <span className="sm-export-dim-text">
                  <span className="sm-export-dim-label">{d.label}</span>
                  <span className="sm-export-dim-hint">{d.hint}</span>
                </span>
              </label>
            ))}
          </div>

          <div className="sm-export-group">
            <div className="sm-export-group-title">Range</div>
            <div className="sm-export-row">
              <select
                value={range}
                onChange={(e) => setRange(e.target.value)}
                aria-label="How far back to export"
              >
                <option value="all">
                  Everything recorded ({fmtDuration(spanSec)})
                </option>
                <option value="60">Last minute</option>
                <option value="300">Last 5 minutes</option>
                <option value="900">Last 15 minutes</option>
                <option value="3600">Last hour</option>
              </select>
              <span className="muted sm-export-count">
                {picked.length} sample{picked.length === 1 ? "" : "s"}
                {picked.length > 0 && ` · ${fmtDuration(pickedSec)}`}
              </span>
            </div>
          </div>

          <div className="sm-export-group">
            <div className="sm-export-group-title">Format</div>
            <div className="monitor-seg" role="group" aria-label="Export format">
              <button
                type="button"
                className={`monitor-seg-btn${format === "csv" ? " is-active" : ""}`}
                onClick={() => setFormat("csv")}
                aria-pressed={format === "csv"}
              >
                CSV
              </button>
              <button
                type="button"
                className={`monitor-seg-btn${format === "json" ? " is-active" : ""}`}
                onClick={() => setFormat("json")}
                aria-pressed={format === "json"}
              >
                JSON
              </button>
            </div>
            <p className="sm-export-note">
              {format === "csv"
                ? "One row per sample, one column per reading — opens in a spreadsheet."
                : "The same rows as nested objects; a missing reading is null, not zero."}
            </p>
          </div>
        </div>

        <div className="modal-foot">
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="primary"
            onClick={doExport}
            disabled={!canExport}
            title={
              !anyDim
                ? "Pick at least one dimension"
                : picked.length === 0
                  ? "Nothing recorded in this range"
                  : undefined
            }
          >
            Export
          </button>
        </div>
      </div>
    </div>
  );
}
