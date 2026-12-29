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

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  type BatteryReading,
  type CpuFreq,
  type NpuFreqInfo,
  type GpuSource,
  type GpuSample,
  type TempZone,
  computeCpuPercents,
  computeNetworkRates,
  computeDiskRates,
} from "@/lib/adb-client";
import { ChartLegend, StackedAreaChart, coreColor } from "@/components/ResourceChart";
import { ChargingControlDialog } from "@/components/ChargingControlDialog";
import { CpuFreqCapDialog } from "@/components/CpuFreqCapDialog";
import { DramFreqCapDialog } from "@/components/DramFreqCapDialog";
import type { ChargingProbe } from "@/lib/charging-control";
import { useI18n } from "@/lib/i18n/provider";
import { Trans } from "@/lib/i18n/trans";

interface Props {
  session: AdbSession;
}

type Tab = "general" | "processes";

/**
 * The metric blocks of the General tab.
 *
 * Collection and display are separate on purpose: a chart you are not
 * looking at is still worth recording (the export can use it), and a
 * metric you do not want to pay for at all — the GPU probe, the power
 * enumeration — can be switched off entirely.
 */
export type MetricKey =
  | "cpu"
  | "memory"
  | "network"
  | "disk"
  | "power"
  | "cpufreq"
  | "drambw"
  | "gpuutil"
  | "gpufreq"
  | "npu"
  | "temp";

const METRIC_KEYS: MetricKey[] = [
  "cpu",
  "memory",
  "network",
  "disk",
  "power",
  "cpufreq",
  "drambw",
  "gpuutil",
  "gpufreq",
  "npu",
  "temp",
];

/**
 * Metrics belong together in the settings sheet, and a group is also a
 * switch: "stop collecting the GPU" is one click, not two.
 *
 * The grouping is by what the numbers describe, which is how people
 * think about a phone that is getting hot: the processor, the graphics
 * unit, memory, the I/O paths, and power with temperature. A group with
 * one member is not worth a header, so memory and the I/O pair are the
 * two small ones.
 */
const METRIC_GROUPS: { label: string; metrics: MetricKey[] }[] = [
  { label: "Processor", metrics: ["cpu", "cpufreq"] },
  { label: "Memory", metrics: ["memory", "drambw"] },
  { label: "Graphics", metrics: ["gpuutil", "gpufreq", "npu"] },
  { label: "Storage and network", metrics: ["disk", "network"] },
  { label: "Power and temperature", metrics: ["power", "temp"] },
];

/** The toolbar checkboxes, and the rows of the collection dialog. */
const METRICS: { key: MetricKey; label: string; hint: string }[] = [
  { key: "cpu", label: "CPU", hint: "Load, total and per core" },
  { key: "memory", label: "Memory", hint: "Used, cache, free, swap" },
  { key: "network", label: "Network", hint: "Bytes per second, both ways, plus session totals" },
  { key: "disk", label: "Disk", hint: "Bytes per second, both ways" },
  { key: "power", label: "Power", hint: "Milliwatts, plus battery level and change" },
  { key: "cpufreq", label: "CPU frequency", hint: "Clock per core, in MHz" },
  { key: "drambw", label: "DRAM bandwidth", hint: "Memory controller throughput and load" },
  { key: "gpuutil", label: "GPU utilisation", hint: "Load percentage" },
  { key: "gpufreq", label: "GPU frequency", hint: "Clock in MHz" },
  { key: "npu", label: "NPU", hint: "AI accelerator clock and utilisation" },
  { key: "temp", label: "Temperature", hint: "Thermal zones, grouped by component" },
];

/**
 * Which blocks are shown, and whether the memory details are expanded.
 *
 * Persisted, because a layout you set up once should still be there
 * after a reload — and because the General tab is the first thing you
 * look at when something feels slow.
 */
interface MonitorPrefs {
  /** What the device is asked for. */
  collect: Record<MetricKey, boolean>;
  /** What is drawn. Always a subset of `collect`. */
  show: Record<MetricKey, boolean>;
  memDetails: boolean;
}

function allOn(): Record<MetricKey, boolean> {
  return Object.fromEntries(METRIC_KEYS.map((k) => [k, true])) as Record<
    MetricKey,
    boolean
  >;
}

const PREFS_KEY = "webadb.online:monitor-prefs";

const DEFAULT_PREFS: MonitorPrefs = {
  collect: allOn(),
  show: allOn(),
  memDetails: true,
};

function loadPrefs(): MonitorPrefs {
  // localStorage does not exist while the page is prerendered, so this
  // has to run on the client only.
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<MonitorPrefs> & {
      /** The pre-split shape; still in people's browsers. */
      visible?: Record<MetricKey, boolean>;
    };

    const collect = allOn();
    const show = allOn();
    for (const key of METRIC_KEYS) {
      const legacy = parsed.visible?.[key];
      const c = parsed.collect?.[key] ?? legacy;
      const s = parsed.show?.[key] ?? legacy;
      collect[key] = typeof c === "boolean" ? c : true;
      show[key] = typeof s === "boolean" ? s : true;
    }
    // Showing something that is not collected is not a state this app
    // has; a hand-edited or half-written pref must not create it.
    for (const key of METRIC_KEYS) {
      if (show[key]) collect[key] = true;
    }

    return {
      collect,
      show,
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
  /** Network bytes since the collection session started. */
  netTotal: { rxBytes: number; txBytes: number } | null;
  disk: { readRate: number; writeRate: number } | null;
  powerMw: number | null;
  /** Battery percentage at this tick, and change from the session start. */
  batteryPct: number | null;
  batteryDeltaPct: number | null;
  /** Clock per core, in MHz. */
  cpuFreq: number[] | null;
  /** GPU load and clock, either of which can be missing. */
  gpu: { util: number | null; mhz: number | null } | null;
  /** Hottest zone per component, in °C. */
  temp: Partial<Record<TempCat, number>> | null;
}

/**
 * How many ticks the log holds. At 1 s that is 10 hours; the charts only
 * ever look at the last 100 s, so this exists purely for the export.
 */
const LOG_MAX = 36_000;

/** Which dimensions the export dialog can include. */
type ExportDim =
  | "cpu"
  | "memory"
  | "network"
  | "disk"
  | "power"
  | "cpufreq"
  | "gpu"
  | "temp";

/** Which collected metric makes a dimension available at all. */
const EXPORT_DIM_SOURCE: Record<ExportDim, MetricKey[]> = {
  cpu: ["cpu"],
  memory: ["memory"],
  network: ["network"],
  disk: ["disk"],
  power: ["power"],
  cpufreq: ["cpufreq"],
  gpu: ["gpuutil", "gpufreq"],
  temp: ["temp"],
};

const EXPORT_DIMS: { key: ExportDim; label: string; hint: string }[] = [
  { key: "cpu", label: "CPU", hint: "Total, plus one column per core" },
  { key: "memory", label: "Memory", hint: "Used, available, free, buffers, cached, dirty, swap" },
  { key: "network", label: "Network", hint: "Bytes per second, both directions, plus session totals" },
  { key: "disk", label: "Disk", hint: "Bytes per second read and written" },
  { key: "power", label: "Power", hint: "Milliwatts, battery level, and change since start" },
  { key: "cpufreq", label: "CPU frequency", hint: "One column per core, in MHz" },
  { key: "gpu", label: "GPU", hint: "Load percentage and clock in MHz" },
  { key: "temp", label: "Temperature", hint: "One column per component, in °C" },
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

/** Byte counts across any magnitude (traffic totals, not rates). */
function fmtDataSize(bytes: number): string {
  const v = Math.max(0, bytes);
  if (v < 1024) return `${Math.round(v)} B`;
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KB`;
  if (v < 1024 * 1024 * 1024) {
    return `${(v / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(v / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** Throughput, in bytes per second. */
function fmtRate(bytesPerSec: number): string {
  return `${fmtDataSize(bytesPerSec)}/s`;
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
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("general");
  const [intervalMs, setIntervalMs] = useState<number>(2000);
  const [paused, setPaused] = useState(false);

  /**
   * Every tick since this device was opened, for the export. A ref
   * because nothing renders from it — the dialog reads it when it opens.
   */
  const logRef = useRef<LogSample[]>([]);
  const [exportOpen, setExportOpen] = useState(false);
  /** The collect/show matrix. */
  const [collectOpen, setCollectOpen] = useState(false);

  /**
   * Which metric blocks are shown. `null` until the saved prefs have
   * been read — the first render has to match the prerendered HTML, so
   * the defaults are used until then.
   */
  const [prefs, setPrefs] = useState<MonitorPrefs | null>(null);
  useEffect(() => {
    setPrefs(loadPrefs());
  }, []);
  const collect = prefs?.collect ?? DEFAULT_PREFS.collect;
  const visible = prefs?.show ?? DEFAULT_PREFS.show;
  const memDetails = prefs?.memDetails ?? DEFAULT_PREFS.memDetails;

  /**
   * The tick is a long-lived callback, so it reads the collection set
   * through a ref instead of a dependency — re-creating the interval
   * every time a checkbox moves would drop the charts' timing.
   */
  const collectRef = useRef(collect);
  useEffect(() => {
    collectRef.current = collect;
  }, [collect]);

  /** Show implies collect: you cannot draw what was never read. */
  function toggleShow(key: MetricKey, on: boolean) {
    setPrefs((prev) => {
      const base = prev ?? loadPrefs();
      const next: MonitorPrefs = {
        ...base,
        show: { ...base.show, [key]: on },
        collect: on ? { ...base.collect, [key]: true } : base.collect,
      };
      savePrefs(next);
      return next;
    });
  }

  /** Turning collection off takes the chart with it. */
  function toggleCollect(key: MetricKey, on: boolean) {
    setPrefs((prev) => {
      const base = prev ?? loadPrefs();
      const next: MonitorPrefs = {
        ...base,
        collect: { ...base.collect, [key]: on },
        show: on ? base.show : { ...base.show, [key]: false },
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
  /** Battery level read independently from the power source. */
  const [batteryNow, setBatteryNow] = useState<BatteryReading | null>(null);
  /** Battery percentage at the first reading of this collection session. */
  const [batteryStartPct, setBatteryStartPct] = useState<number | null>(null);
  /** Charging-control probe; also drives the power card's toggle label. */
  const [chargingProbe, setChargingProbe] = useState<ChargingProbe | null>(null);
  const [chargingOpen, setChargingOpen] = useState(false);
  const [cpuCapOpen, setCpuCapOpen] = useState(false);
  /** Total network bytes since collection started. */
  const [netTotals, setNetTotals] = useState({ rxBytes: 0, txBytes: 0 });

  /** CPU clock per core, and the GPU's load and clock. */
  const [cpuFreqNow, setCpuFreqNow] = useState<CpuFreq[] | null>(null);
  const [cpuFreqError, setCpuFreqError] = useState<string | null>(null);
  const [dramFreqNow, setDramFreqNow] = useState<number | null>(null);
  const [dramFreqHistory, setDramFreqHistory] = useState<number[]>([]);
  const [dramFreqError, setDramFreqError] = useState<string | null>(null);
  const [dramCapOpen, setDramCapOpen] = useState(false);
  const [dramBwNow, setDramBwNow] = useState<{
    name: string;
    mbps: number;
    load: number | null;
  } | null>(null);
  const [dramBwHistory, setDramBwHistory] = useState<number[]>([]);
  const [dramBwError, setDramBwError] = useState<string | null>(null);
  const [npuNow, setNpuNow] = useState<{
    info: NpuFreqInfo;
    mhz: number;
    util: number | null;
  } | null>(null);
  const [npuFreqHistory, setNpuFreqHistory] = useState<number[]>([]);
  const [npuUtilHistory, setNpuUtilHistory] = useState<number[]>([]);
  const [npuError, setNpuError] = useState<string | null>(null);
  const [gpuNow, setGpuNow] = useState<GpuSample | null>(null);
  const [gpuSource, setGpuSource] = useState<GpuSource | null>(null);
  const [gpuError, setGpuError] = useState<string | null>(null);
  /** Every thermal zone the device exposes, as of the last tick. */
  const [tempNow, setTempNow] = useState<TempZone[] | null>(null);
  const [tempError, setTempError] = useState<string | null>(null);

  // ── Chart history ────────────────────────────────────────────────────────
  // One entry per tick. The charts need the *past*, not the present, so
  // these ring buffers are what turns the old bars into curves.
  const [cpuHistory, setCpuHistory] = useState<number[][]>([]);
  const [memHistory, setMemHistory] = useState<MemSample[]>([]);
  const [netHistory, setNetHistory] = useState<NetRates[]>([]);
  const [diskHistory, setDiskHistory] = useState<DiskRates[]>([]);
  const [netNow, setNetNow] = useState<NetRates | null>(null);
  const [diskNow, setDiskNow] = useState<DiskRates | null>(null);
  /** Per-core MHz, one row per tick. */
  const [cpuFreqHistory, setCpuFreqHistory] = useState<number[][]>([]);
  const [gpuUtilHistory, setGpuUtilHistory] = useState<number[]>([]);
  const [gpuFreqHistory, setGpuFreqHistory] = useState<number[]>([]);
  /** Hottest zone per component, one column per entry of TEMP_CATS. */
  const [tempHistory, setTempHistory] = useState<number[][]>([]);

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
    setBatteryNow(null);
    setBatteryStartPct(null);
    batteryStartRef.current = null;
    netTotalsRef.current = { rxBytes: 0, txBytes: 0 };
    setNetTotals({ rxBytes: 0, txBytes: 0 });
    setCpuFreqHistory([]);
    setCpuFreqNow(null);
    setCpuFreqError(null);
    setDramFreqHistory([]);
    setDramFreqNow(null);
    setDramFreqError(null);
    setDramBwHistory([]);
    setDramBwNow(null);
    setDramBwError(null);
    setNpuFreqHistory([]);
    setNpuUtilHistory([]);
    setNpuNow(null);
    setNpuError(null);
    setGpuUtilHistory([]);
    setGpuFreqHistory([]);
    setGpuNow(null);
    setGpuSource(null);
    setGpuError(null);
    gpuProbeRef.current = null;
    setTempHistory([]);
    setTempNow(null);
    setTempError(null);
    prevCpuRef.current = null;
    prevNetRef.current = null;
    prevDiskRef.current = null;
    // The new device may expose its power a different way — probe again.
    powerProbeRef.current = null;
    setChargingProbe(null);
    setChargingOpen(false);
    // The log describes the previous device; it must not end up in this
    // device's export.
    logRef.current = [];
  }, [session]);

  // Keep the power card's toggle label honest without waiting for the
  // dialog: one cheap probe when the Power block becomes visible.
  useEffect(() => {
    if (!visible.power) return;
    let cancelled = false;
    getAdbClient()
      .probeChargingControl()
      .then((probe) => {
        if (!cancelled) setChargingProbe(probe);
      })
      .catch(() => {
        // Charging control is optional; the power chart still works.
      });
    return () => {
      cancelled = true;
    };
  }, [session, visible.power]);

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
  /** Battery baseline for the session delta; a ref so the tick sees it. */
  const batteryStartRef = useRef<number | null>(null);
  /** Network byte totals accumulated from consecutive RX/TX counters. */
  const netTotalsRef = useRef({ rxBytes: 0, txBytes: 0 });
  /** Set once a source is denied by the device, so we stop asking for it. */
  const netBlockedRef = useRef(false);
  const diskBlockedRef = useRef(false);
  /**
   * The power source found by the one-off probe. `null` means "not
   * probed yet"; once probed, the same source is read every tick so we
   * never pay for the full enumeration again.
   */
  const powerProbeRef = useRef<{ source: PowerSource | null } | null>(null);
  /**
   * Same idea for the GPU: the vendor nodes are found once, then read
   * every tick. `source: null` means the device has none.
   */
  const gpuProbeRef = useRef<{ source: GpuSource | null } | null>(null);

  const tick = useCallback(async () => {
    const client = getAdbClient();
    const now = Date.now();

    // Everything is fetched in parallel, but the sources are settled
    // separately: a denied `/proc/diskstats` must not stop the CPU and
    // memory charts from updating.
    // A source that is switched off is not asked for at all — the point
    // of the collect checkboxes is to stop paying for it, not to hide it.
    const collectNow = collectRef.current;

    const [coreRes, netRes, diskRes, powerRes, cpuFreqRes, dramRes, dramBwRes, npuRes, gpuRes, tempRes, batteryRes] =
      await Promise.allSettled([
        // The two base readings follow their own checkboxes; the process
        // list is not a chart, it is the Processes tab, and stays.
        Promise.all([
          collectNow.cpu ? client.getCpuStats() : null,
          collectNow.memory ? client.getMemoryInfo() : null,
          client.getProcessList(),
        ]),
        collectNow.network && !netBlockedRef.current
          ? client.getNetworkCounters()
          : Promise.resolve(null),
        collectNow.disk && !diskBlockedRef.current
          ? client.getDiskCounters()
          : Promise.resolve(null),
        // Probe once, then keep reading whatever worked.
        (async () => {
          if (!collectNow.power) return null;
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
        // CPU clock: one read of the cpufreq nodes per tick.
        collectNow.cpufreq
          ? client.getCpuFrequencies()
          : Promise.resolve(null),
        // DRAM bus clock: discover/read the devfreq node with the same toggle.
        collectNow.cpufreq
          ? client.getDramFreqInfo()
          : Promise.resolve(null),
        // DRAM controller bandwidth (kBps from devfreq bwmon nodes).
        collectNow.drambw
          ? client.getDramBandwidthInfo()
          : Promise.resolve(null),
        // NPU / AI accelerator devfreq clock and optional load.
        collectNow.npu
          ? client.getNpuFreqInfo()
          : Promise.resolve(null),
        // GPU: the vendor nodes are found once, then read every tick.
        (async () => {
          if (!collectNow.gpuutil && !collectNow.gpufreq) return null;
          if (!gpuProbeRef.current) {
            const source = await client.probeGpuSource();
            gpuProbeRef.current = { source };
            setGpuSource(source);
            if (!source) {
              setGpuError("no readable GPU nodes on this device");
              return null;
            }
          }
          const source = gpuProbeRef.current.source;
          if (!source) return null;
          return client.readGpu(source);
        })(),
        // Thermal zones: one small loop over /sys/class/thermal, no probe
        // — the zone set is fixed for the session and a change is cheap.
        collectNow.temp ? client.getTemperatures() : Promise.resolve(null),
        // Battery level is independent of the power sensor: a powercap
        // source has no percentage, and the fuel gauge often lives on a
        // different power_supply entry.
        collectNow.power ? client.readBattery() : Promise.resolve(null),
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
    // Null when that metric is not collected — nothing is differenced,
    // nothing is drawn, and the chart keeps what it already has.
    const pcts = nextCpu
      ? computeCpuPercents(prevCpuRef.current, nextCpu)
      : null;
    if (nextCpu) {
      prevCpuRef.current = nextCpu;
      setCpu(nextCpu);
      setCpuPct(pcts);
    }
    if (nextMem) setMem(nextMem);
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
      const prevCounters = prevNetRef.current;
      const net = computeNetworkRates(prevCounters, netRes.value, dtSec);
      prevNetRef.current = netRes.value;
      // Accumulate session byte totals from consecutive boot counters.
      // A negative delta means the device rebooted/counter reset — don't
      // subtract from the session total.
      if (prevCounters) {
        const rxDelta = Math.max(0, netRes.value.rxBytes - prevCounters.rxBytes);
        const txDelta = Math.max(0, netRes.value.txBytes - prevCounters.txBytes);
        if (rxDelta || txDelta) {
          netTotalsRef.current = {
            rxBytes: netTotalsRef.current.rxBytes + rxDelta,
            txBytes: netTotalsRef.current.txBytes + txDelta,
          };
          setNetTotals(netTotalsRef.current);
        }
      }
      setNetNow(net);
      if (dtSec > 0) netSample = net;
      // The first tick has no previous sample, so there is no rate yet —
      // pushing a zero would draw a false dip at the left edge.
      if (dtSec > 0) setNetHistory((prev) => push(prev, net));
    } else if (netRes.status === "rejected") {
      const msg = errText(netRes.reason);
      setNetError(msg);
      if (isPermissionDenied(msg)) netBlockedRef.current = true;
    } else {
      // Network collection is off (or blocked): forget the previous
      // counters so re-enabling doesn't diff across the gap and spike.
      prevNetRef.current = null;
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

    // ── Battery level (collected with Power) ──────────────────────────────
    if (batteryRes.status === "fulfilled" && batteryRes.value) {
      const reading = batteryRes.value;
      setBatteryNow(reading);
      if (batteryStartRef.current === null) {
        batteryStartRef.current = reading.capacity;
        setBatteryStartPct(reading.capacity);
      }
    } else if (batteryRes.status === "rejected") {
      // Battery is optional; keep the last value rather than failing Power.
    }

    // ── CPU clock ─────────────────────────────────────────────────────────
    let cpuFreqSample: number[] | null = null;
    if (cpuFreqRes.status === "fulfilled" && cpuFreqRes.value) {
      setCpuFreqError(null);
      setCpuFreqNow(cpuFreqRes.value);
      // A core that is offline has no node, so rows can be shorter than
      // the core count; the chart indexes by position, so pad with the
      // last known value rather than dropping to zero.
      const cores = nextCpu?.perCpu.length ?? cpuFreqRes.value.length;
      const row = new Array<number>(cores).fill(0);
      for (const f of cpuFreqRes.value) {
        if (f.core < cores) row[f.core] = f.khz / 1000;
      }
      setCpuFreqHistory((prev) => push(prev, row));
      if (cpuFreqRes.value.length) cpuFreqSample = row;
    } else if (cpuFreqRes.status === "rejected") {
      setCpuFreqError(errText(cpuFreqRes.reason));
    }

    // ── DRAM clock ────────────────────────────────────────────────────────
    if (dramRes.status === "fulfilled") {
      if (dramRes.value) {
        setDramFreqError(null);
        setDramFreqNow(dramRes.value.curHz);
        setDramFreqHistory((prev) =>
          push(prev, dramRes.value!.curHz / 1_000_000),
        );
      } else {
        setDramFreqNow(null);
        setDramFreqError("no readable DRAM devfreq node on this device");
      }
    } else {
      setDramFreqError(errText(dramRes.reason));
    }

    // ── DRAM bandwidth ────────────────────────────────────────────────────
    if (dramBwRes.status === "fulfilled") {
      if (dramBwRes.value) {
        const mbps = dramBwRes.value.curKbps / 1000;
        setDramBwError(null);
        setDramBwNow({
          name: dramBwRes.value.name,
          mbps,
          load: dramBwRes.value.load,
        });
        setDramBwHistory((prev) => push(prev, mbps));
      } else {
        setDramBwNow(null);
        setDramBwError("no readable DRAM bandwidth devfreq node on this device");
      }
    } else if (dramBwRes.status === "rejected") {
      setDramBwError(errText(dramBwRes.reason));
    }

    // ── NPU ───────────────────────────────────────────────────────────────
    if (npuRes.status === "fulfilled") {
      if (npuRes.value) {
        const mhz = npuRes.value.curHz / 1_000_000;
        setNpuError(null);
        setNpuNow({
          info: npuRes.value,
          mhz,
          util: npuRes.value.load,
        });
        setNpuFreqHistory((prev) => push(prev, mhz));
        if (npuRes.value.load !== null) {
          setNpuUtilHistory((prev) => push(prev, npuRes.value!.load!));
        }
      } else {
        setNpuNow(null);
        setNpuError("no readable NPU devfreq node on this device");
      }
    } else if (npuRes.status === "rejected") {
      setNpuError(errText(npuRes.reason));
    }

    // ── GPU ───────────────────────────────────────────────────────────────
    let gpuSample: { util: number | null; mhz: number | null } | null = null;
    if (gpuRes.status === "fulfilled" && gpuRes.value) {
      setGpuError(null);
      const gpu = gpuRes.value;
      setGpuNow(gpu);
      if (gpu.util !== null) setGpuUtilHistory((prev) => push(prev, gpu.util!));
      if (gpu.mhz !== null) setGpuFreqHistory((prev) => push(prev, gpu.mhz!));
      if (gpu.util !== null || gpu.mhz !== null) gpuSample = gpu;
    } else if (gpuRes.status === "rejected") {
      setGpuError(errText(gpuRes.reason));
    }

    // ── Temperature ───────────────────────────────────────────────────────
    let tempSample: Partial<Record<TempCat, number>> | null = null;
    if (tempRes.status === "fulfilled" && tempRes.value) {
      setTempError(null);
      setTempNow(tempRes.value);
      const cats = tempByCategory(tempRes.value);
      if (Object.keys(cats).length) {
        tempSample = cats;
        setTempHistory((prev) => {
          // A zone can vanish (a core goes offline); carry the last value
          // forward rather than dropping the line to 0 °C, which would
          // read as a broken sensor rather than a missing one.
          const last = prev[prev.length - 1];
          const row = TEMP_CATS.map(
            (c, i) => cats[c.key] ?? last?.[i] ?? 0,
          );
          return push(prev, row);
        });
      }
    } else if (tempRes.status === "rejected") {
      setTempError(errText(tempRes.reason));
    }

    // The very first tick has no previous sample to diff against, so
    // every percentage is null — there is nothing to plot yet.
    if (pcts && pcts.some((v) => v !== null) && nextCpu) {
      const row = pcts.map((v) => v ?? 0);
      setCpuHistory((prev) => push(prev, row));
      if (nextMem) setMemHistory((prev) => push(prev, memSample(nextMem)));

      // The chart buffer is a window; the log is the whole session.
      const log = logRef.current;
      log.push({
        t: now,
        cpu: row,
        cpuTotal: row.reduce((a, b) => a + b, 0) / Math.max(1, row.length),
        mem: nextMem ?? null,
        net: netSample,
        netTotal: netSample
          ? {
              rxBytes: netTotalsRef.current.rxBytes,
              txBytes: netTotalsRef.current.txBytes,
            }
          : null,
        disk: diskSample,
        powerMw:
          powerRes.status === "fulfilled" && powerRes.value
            ? powerRes.value.milliwatts
            : null,
        batteryPct:
          batteryRes.status === "fulfilled" && batteryRes.value
            ? batteryRes.value.capacity
            : null,
        batteryDeltaPct:
          batteryRes.status === "fulfilled" &&
          batteryRes.value &&
          batteryStartRef.current !== null
            ? round1(batteryRes.value.capacity - batteryStartRef.current)
            : null,
        cpuFreq: cpuFreqSample,
        gpu: gpuSample,
        temp: tempSample,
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
            {t("General")}</button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "processes"}
            className={`monitor-tab${tab === "processes" ? " is-active" : ""}`}
            onClick={() => setTab("processes")}
          >
            {t("Processes ({0})", { 0: procs.length })}</button>
        </div>
        <div className="monitor-toolbar">
          {/* Which charts are on lives in the ⚙ sheet now — thirteen
              checkboxes across the toolbar was a wall, and that sheet is
              where collection is decided anyway. This count keeps the
              toolbar answering "is something hidden?". */}
          <span
            className="monitor-toolbar-count"
            title={t("Charts shown / available")}
            hidden={tab !== "general"}
          >
            {METRIC_KEYS.filter((k) => visible[k]).length}/{METRIC_KEYS.length}
          </span>
          <span className="monitor-toolbar-sep" aria-hidden="true" />
          <select
            value={intervalMs}
            onChange={(e) => setIntervalMs(Number(e.target.value))}
            aria-label={t("Refresh interval")}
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
            title={(paused ? t("Resume polling") : t("Pause polling"))}
          >
            {paused ? "▶" : "❚❚"}
          </button>
          <button
            type="button"
            onClick={() => void tick()}
            title={t("Refresh now")}
          >
            ↻
          </button>
          <button
            type="button"
            onClick={() => setCollectOpen(true)}
            title={t("Choose what is collected and what is shown")}
            aria-label={t("Data collection settings")}
          >
            ⚙
          </button>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            title={t("Export the recorded data as a file")}
            hidden={tab !== "general"}
          >
            {t("Export")}</button>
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
          batteryNow={batteryNow}
          batteryStartPct={batteryStartPct}
          netTotals={netTotals}
          cpuFreqNow={cpuFreqNow}
          cpuFreqHistory={cpuFreqHistory}
          cpuFreqError={cpuFreqError}
          dramFreqNow={dramFreqNow}
          dramFreqHistory={dramFreqHistory}
          dramFreqError={dramFreqError}
          dramBwNow={dramBwNow}
          dramBwHistory={dramBwHistory}
          dramBwError={dramBwError}
          npuNow={npuNow}
          npuFreqHistory={npuFreqHistory}
          npuUtilHistory={npuUtilHistory}
          npuError={npuError}
          gpuNow={gpuNow}
          gpuSource={gpuSource}
          gpuError={gpuError}
          gpuUtilHistory={gpuUtilHistory}
          gpuFreqHistory={gpuFreqHistory}
          tempNow={tempNow}
          tempHistory={tempHistory}
          tempError={tempError}
          intervalMs={intervalMs}
          visible={visible}
          memDetails={memDetails}
          chargingProbe={chargingProbe}
          onToggleMetric={toggleShow}
          onToggleMemDetails={toggleMemDetails}
          onOpenCharging={() => setChargingOpen(true)}
          onOpenCpuCaps={() => setCpuCapOpen(true)}
          onOpenDramCaps={() => setDramCapOpen(true)}
        />
      )}
      {exportOpen && (
        <ExportDialog
          log={logRef.current}
          collected={collect}
          onClose={() => setExportOpen(false)}
        />
      )}
      {chargingOpen && (
        <ChargingControlDialog
          adb={getAdbClient()}
          battery={batteryNow}
          onClose={() => setChargingOpen(false)}
          onProbe={setChargingProbe}
        />
      )}
      {cpuCapOpen && (
        <CpuFreqCapDialog
          adb={getAdbClient()}
          onClose={() => setCpuCapOpen(false)}
        />
      )}
      {dramCapOpen && (
        <DramFreqCapDialog
          adb={getAdbClient()}
          onClose={() => setDramCapOpen(false)}
        />
      )}
      {collectOpen && (
        <CollectDialog
          collect={collect}
          show={visible}
          onCollect={toggleCollect}
          onShow={toggleShow}
          onClose={() => setCollectOpen(false)}
        />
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
  action,
  children,
}: {
  title: string;
  summary?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="monitor-section">
      <div className="monitor-section-head">
        <h3>{title}</h3>
        <div className="monitor-section-tools">
          {summary}
          {action}
        </div>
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
  batteryNow: BatteryReading | null;
  batteryStartPct: number | null;
  netTotals: { rxBytes: number; txBytes: number };
  cpuFreqNow: CpuFreq[] | null;
  cpuFreqHistory: number[][];
  cpuFreqError: string | null;
  dramFreqNow: number | null;
  dramFreqHistory: number[];
  dramFreqError: string | null;
  dramBwNow: { name: string; mbps: number; load: number | null } | null;
  dramBwHistory: number[];
  dramBwError: string | null;
  npuNow: { info: NpuFreqInfo; mhz: number; util: number | null } | null;
  npuFreqHistory: number[];
  npuUtilHistory: number[];
  npuError: string | null;
  gpuNow: GpuSample | null;
  gpuSource: GpuSource | null;
  gpuError: string | null;
  gpuUtilHistory: number[];
  gpuFreqHistory: number[];
  tempNow: TempZone[] | null;
  tempHistory: number[][];
  tempError: string | null;
  intervalMs: number;
  /** Which metric blocks are shown. */
  visible: Record<MetricKey, boolean>;
  /** Whether the memory block's detail list is expanded. */
  memDetails: boolean;
  chargingProbe: ChargingProbe | null;
  onToggleMetric: (key: MetricKey, on: boolean) => void;
  onToggleMemDetails: (on: boolean) => void;
  onOpenCharging: () => void;
  onOpenCpuCaps: () => void;
  onOpenDramCaps: () => void;
}

/** GNOME's memory colours: apps blue, cache green, free grey. */
const MEM_COLORS = { apps: "#3584e4", cache: "#33d17a", free: "#c0c4cc" };
/** Network: download blue, upload green — the GNOME Resources pairing. */
const NET_COLORS = { rx: "#3584e4", tx: "#33d17a" };
/** Disk: read blue, write orange, so the two directions read apart. */
const DISK_COLORS = { read: "#1c71d8", write: "#ff7800" };
/** Power: GNOME yellow — it reads as energy without clashing. */
const POWER_COLOR = "#f6d32d";
/** GPU: GNOME purple; distinct from every core colour and from power. */
const GPU_COLOR = "#9141ac";
/** DRAM bus clock: GNOME green. */
const DRAM_COLOR = "#26a269";
/** DRAM bandwidth: blue, distinct from the frequency line. */
const DRAM_BW_COLOR = "#1c71d8";
/** NPU: GNOME orange. */
const NPU_COLOR = "#e66100";

/**
 * Thermal zones, folded into components.
 *
 * The kernel names zones after whatever the board vendor felt like
 * ("cpu-0-0", "soc_thermal", "quiet_therm", "gpu", "pa_therm0"), and a
 * phone can expose thirty of them. Charts want a handful of stable
 * series, so each zone is filed under the first pattern that matches and
 * a category's value is its hottest zone. Order matters: "soc" is the
 * processor, "pa_therm0" is the power amplifier, and so on.
 */
type TempCat = "cpu" | "gpu" | "batt" | "skin" | "other";

const TEMP_CATS: {
  key: TempCat;
  label: string;
  color: string;
  match: RegExp;
}[] = [
  { key: "cpu", label: "CPU", color: "#e01b24", match: /cpu|cluster|core|soc|ap_?therm/i },
  { key: "gpu", label: "GPU", color: "#9141ac", match: /gpu|kgsl|mali/i },
  { key: "batt", label: "Battery", color: "#33d17a", match: /batt|bms|chg|charg|usb/i },
  { key: "skin", label: "Skin", color: "#f6d32d", match: /skin|shell|back|frame|quiet|display/i },
  { key: "other", label: "Other", color: "#9a9996", match: /.*/ },
];

/** File a zone under the first category that claims its name. */
function tempCat(type: string): TempCat {
  return TEMP_CATS.find((c) => c.match.test(type))!.key;
}

/** Hottest zone per category, for one reading. */
function tempByCategory(zones: TempZone[]): Partial<Record<TempCat, number>> {
  const out: Partial<Record<TempCat, number>> = {};
  for (const z of zones) {
    const key = tempCat(z.type);
    const prev = out[key];
    if (prev === undefined || z.celsius > prev) out[key] = z.celsius;
  }
  return out;
}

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
  batteryNow,
  batteryStartPct,
  netTotals,
  cpuFreqNow,
  cpuFreqHistory,
  cpuFreqError,
  dramFreqNow,
  dramFreqHistory,
  dramFreqError,
  dramBwNow,
  dramBwHistory,
  dramBwError,
  npuNow,
  npuFreqHistory,
  npuUtilHistory,
  npuError,
  gpuNow,
  gpuSource,
  gpuError,
  gpuUtilHistory,
  gpuFreqHistory,
  tempNow,
  tempHistory,
  tempError,
  intervalMs,
  visible,
  memDetails,
  chargingProbe,
  onToggleMetric,
  onToggleMemDetails,
  onOpenCharging,
  onOpenCpuCaps,
  onOpenDramCaps,
}: GeneralTabProps) {
  const { t } = useI18n();
  const [cpuMode, setCpuMode] = useState<"all" | "total">("all");
  /**
   * Cores the reader switched off in the chart.
   *
   * The series is hidden, not dropped: the history keeps sampling it, so
   * switching it back on shows the curve immediately instead of starting
   * from nothing.
   */
  const [hiddenCores, setHiddenCores] = useState<Set<number>>(() => new Set());
  /** Temperature components switched off in the temperature chart. */
  const [hiddenTempCats, setHiddenTempCats] = useState<Set<TempCat>>(
    () => new Set(),
  );
  /**
   * Series switched off in the other charts (memory, network, disk, power,
   * GPU). Keys are "<group>:<seriesKey>" so one set covers every chart and
   * the groups cannot collide.
   */
  const [hiddenSeries, setHiddenSeries] = useState<Set<string>>(
    () => new Set(),
  );

  const cores = cpu?.perCpu ?? [];
  const coreCount = cores.length;
  /** The cores whose bands are drawn — every core not switched off. */
  const visibleCoreIndexes = useMemo(
    () => cores.map((_, i) => i).filter((i) => !hiddenCores.has(i)),
    [cores, hiddenCores],
  );

  /** Switch one core's curve on or off. */
  const toggleCore = useCallback((i: number) => {
    setHiddenCores((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }, []);

  /** Switch one temperature component's curve on or off. */
  const toggleTempCat = useCallback((key: TempCat) => {
    setHiddenTempCats((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  /** Switch one series in any other chart on or off. */
  const toggleSeries = useCallback((key: string) => {
    setHiddenSeries((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  // ── CPU series ───────────────────────────────────────────────────────────
  // "All CPUs" stacks one band per core (GNOME's Resources default).
  // "Total" collapses them into a single band. Each legend entry is a
  // switch for its own core: clicking hides that band, clicking again
  // brings it back. Hidden cores stay in the legend (dimmed) so they can
  // be turned back on.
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
    return visibleCoreIndexes.map((i) => ({
      key: cores[i].label,
      label: `CPU${i + 1}`,
      color: coreColor(i),
      values: cpuHistory.map((row) => row[i] ?? 0),
    }));
  }, [cpuHistory, coreCount, cpuMode, cores, visibleCoreIndexes]);

  const legendItems = useMemo(() => {
    if (cpuMode === "total") return [];
    return cores.map((core, i) => ({
      label: `CPU${i + 1}`,
      color: coreColor(i),
      value: fmtPercent(cpuPct?.[i] ?? null),
      hidden: hiddenCores.has(i),
    }));
  }, [cores, cpuPct, cpuMode, hiddenCores]);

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
    ].filter((s) => !hiddenSeries.has(`mem:${s.key}`)),
    [memHistory, hiddenSeries],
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
    ].filter((s) => !hiddenSeries.has(`net:${s.key}`)),
    [netHistory, hiddenSeries],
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
    ].filter((s) => !hiddenSeries.has(`disk:${s.key}`)),
    [diskHistory, hiddenSeries],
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
    ].filter((s) => !hiddenSeries.has(`power:${s.key}`)),
    [powerHistory, hiddenSeries],
  );
  // ── CPU frequency series ─────────────────────────────────────────────────
  // Independent lines, not a stack: eight cores at 1.8 GHz are not
  // "14 GHz", they are eight readings of the same quantity. The same
  // hidden-core set applies: switching a CPU off in the load chart also
  // switches its clock line off, because it is the same CPU.
  const cpuFreqSeries = useMemo(
    () =>
      visibleCoreIndexes.map((i) => ({
        key: `cpu${i}-mhz`,
        label: `CPU${i + 1}`,
        color: coreColor(i),
        values: cpuFreqHistory.map((row) => row[i] ?? 0),
      })),
    [visibleCoreIndexes, cpuFreqHistory],
  );
  const cpuFreqMax = Math.max(
    1000,
    niceMax(cpuFreqSeries.flatMap((s) => s.values)),
  );
  const cpuFreqNowValue = (i: number): string => {
    const f = cpuFreqNow?.find((x) => x.core === i);
    return f ? `${Math.round(f.khz / 1000)} MHz` : "—";
  };
  const cpuFreqAvg = cpuFreqNow?.length
    ? cpuFreqNow.reduce((a, f) => a + f.khz, 0) / cpuFreqNow.length / 1000
    : null;

  // ── DRAM clock series ────────────────────────────────────────────────────
  const dramFreqSeries = useMemo(
    () => [
      {
        key: "dram",
        label: "DRAM",
        color: DRAM_COLOR,
        values: dramFreqHistory,
      },
    ],
    [dramFreqHistory],
  );
  const dramFreqMax = Math.max(100, niceMax(dramFreqHistory));

  // ── DRAM bandwidth series ───────────────────────────────────────────────
  const dramBwSeries = useMemo(
    () => [
      {
        key: "drambw",
        label: "DRAM",
        color: DRAM_BW_COLOR,
        values: dramBwHistory,
      },
    ],
    [dramBwHistory],
  );
  const dramBwMax = Math.max(100, niceMax(dramBwHistory));

  // ── NPU series ──────────────────────────────────────────────────────────
  const npuFreqSeries = useMemo(
    () => [
      {
        key: "npufreq",
        label: npuNow?.info.name ?? "NPU",
        color: NPU_COLOR,
        values: npuFreqHistory,
      },
    ],
    [npuNow?.info.name, npuFreqHistory],
  );
  const npuFreqMax = Math.max(100, niceMax(npuFreqHistory));
  const npuUtilSeries = useMemo(
    () => [
      {
        key: "npuutil",
        label: "NPU",
        color: NPU_COLOR,
        values: npuUtilHistory,
      },
    ],
    [npuUtilHistory],
  );

  // ── GPU series ───────────────────────────────────────────────────────────
  const gpuUtilSeries = useMemo(
    () => [
      {
        key: "gpuutil",
        label: "GPU",
        color: GPU_COLOR,
        values: gpuUtilHistory,
      },
    ].filter((s) => !hiddenSeries.has(`gpuutil:${s.key}`)),
    [gpuUtilHistory, hiddenSeries],
  );
  const gpuFreqSeries = useMemo(
    () => [
      {
        key: "gpufreq",
        label: "GPU",
        color: GPU_COLOR,
        values: gpuFreqHistory,
      },
    ].filter((s) => !hiddenSeries.has(`gpufreq:${s.key}`)),
    [gpuFreqHistory, hiddenSeries],
  );
  const gpuFreqMax = Math.max(100, niceMax(gpuFreqHistory));

  // ── Temperature series ───────────────────────────────────────────────────
  // One line per component, independent (they are readings, not parts of
  // a total). Only components this device actually reports get a line.
  // The components whose curves are drawn are the ones not switched off
  // in the legend; the hidden ones still keep their readings in
  // `tempHistory` so turning one back on shows the curve at once.
  const presentTempCats = useMemo(
    () => TEMP_CATS.filter((_, i) => tempHistory.some((row) => (row[i] ?? 0) > 0)),
    [tempHistory],
  );
  const visibleTempCats = useMemo(
    () => presentTempCats.filter((c) => !hiddenTempCats.has(c.key)),
    [presentTempCats, hiddenTempCats],
  );
  const tempSeries = useMemo(
    () =>
      visibleTempCats.map((c) => ({
        key: `temp-${c.key}`,
        label: c.label,
        color: c.color,
        values: tempHistory.map((row) => row[TEMP_CATS.indexOf(c)] ?? 0),
      })),
    [visibleTempCats, tempHistory],
  );
  const tempMax = Math.max(
    60,
    Math.ceil(niceMax(tempSeries.flatMap((s) => s.values)) / 10) * 10,
  );
  /**
   * Every zone, laid out in a fixed order: component first (the same
   * order as the chart), then the kernel's own name. Sorting by
   * temperature makes the rows swap places every tick, which turns
   * reading the list into a hunt — the list has to be findable, not
   * ranked. The hottest one is called out in the section header.
   */
  const tempGroups = useMemo(() => {
    if (!tempNow) return [];
    return TEMP_CATS.map((cat) => {
      const zones = tempNow
        .filter((z) => tempCat(z.type) === cat.key)
        .sort((a, b) => a.type.localeCompare(b.type));
      const hottest = zones.reduce<number | null>(
        (m, z) => (m === null ? z.celsius : Math.max(m, z.celsius)),
        null,
      );
      return { cat, zones, hottest };
    }).filter((g) => g.zones.length > 0);
  }, [tempNow]);
  const hottest = useMemo(() => {
    if (!tempNow?.length) return undefined;
    return [...tempNow].sort((a, b) => b.celsius - a.celsius)[0];
  }, [tempNow]);

  const powerMaxW = niceMax(powerHistory.map((mw) => mw / 1000));
  const batteryPct = batteryNow?.capacity ?? powerNow?.capacity ?? null;
  const batteryDelta =
    batteryNow && batteryStartPct !== null
      ? round1(batteryNow.capacity - batteryStartPct)
      : null;
  const batteryStatus = batteryNow?.status ?? powerNow?.status ?? null;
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
            <div className="monitor-seg" role="group" aria-label={t("CPU chart mode")}>
              <button
                type="button"
                className={`monitor-seg-btn${cpuMode === "all" ? " is-active" : ""}`}
                onClick={() => setCpuMode("all")}
                aria-pressed={cpuMode === "all"}
              >
                {t("All CPUs")}</button>
              <button
                type="button"
                className={`monitor-seg-btn${cpuMode === "total" ? " is-active" : ""}`}
                onClick={() => setCpuMode("total")}
                aria-pressed={cpuMode === "total"}
              >
                {t("Total")}</button>
            </div>
          ) : undefined
        }
      >
        {!cpu && <p className="muted">{t("Sampling…")}</p>}
        {cpu && coreCount === 0 && (
          <p className="muted">{t("No per-core stats available.")}</p>
        )}

        {coreCount > 0 && (
          <>
            <StackedAreaChart
              series={cpuSeries}
              /* Every core contributes up to 100 %, so the stack has to be
                 scaled by the core count for the top of it to read as the
                 average load. This is what GNOME does. Only the cores
                 being shown count: switch one off and the rest spread
                 over the full axis, which is the same thing a single
                 focused core gets. */
              scale={
                cpuMode === "total"
                  ? 1
                  : Math.max(1, visibleCoreIndexes.length)
              }
              max={100}
              height={170}
              ticks={[0, 20, 40, 60, 80, 100]}
              formatTick={(v) => `${Math.round(v)} %`}
              xLabels={WINDOW_LABELS}
              emptyLabel={
                cpuMode === "all" && visibleCoreIndexes.length === 0
                  ? t("All curves are hidden")
                  : t("Waiting for the second sample…")
              }
              windowSec={WINDOW_SEC}
              sampleSec={sampleSec}
            />
            {cpuMode === "all" && (
              <ChartLegend items={legendItems} onToggle={toggleCore} />
            )}
            {cpuMode === "all" && hiddenCores.size > 0 && (
              <button
                type="button"
                className="monitor-focus-clear"
                onClick={() => setHiddenCores(new Set())}
              >
                {t("Show all CPUs")}</button>
            )}
          </>
        )}
      </MonitorSection>
      )}

      {/* ── Memory ─────────────────────────────────────────────────────── */}
      {visible.memory && (
      <MonitorSection
        title={t("Memory and Swap")}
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
          <p className="muted">{t("Sampling…")}</p>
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
              emptyLabel={
                memSeries.length === 0
                  ? t("All curves are hidden")
                  : t("Waiting for the second sample…")
              }
            />
            <ChartLegend
              items={[
                {
                  label: "Applications",
                  color: MEM_COLORS.apps,
                  value: fmtBytes(mem.total - mem.available),
                  hidden: hiddenSeries.has("mem:apps"),
                },
                {
                  label: "Cache",
                  color: MEM_COLORS.cache,
                  value: fmtBytes(Math.min(mem.buffers + mem.cached, mem.available)),
                  hidden: hiddenSeries.has("mem:cache"),
                },
                {
                  label: "Free",
                  color: MEM_COLORS.free,
                  value: fmtBytes(mem.available - Math.min(mem.buffers + mem.cached, mem.available)),
                  hidden: hiddenSeries.has("mem:free"),
                },
              ]}
              onToggle={(i) => toggleSeries(`mem:${["apps", "cache", "free"][i]}`)}
            />
            <button
              type="button"
              className="monitor-details-toggle"
              onClick={() => onToggleMemDetails(!memDetails)}
              aria-expanded={memDetails}
            >
              <Trans id="{0}Details" values={{ 0: <span className="monitor-details-caret" aria-hidden="true">
                {memDetails ? "▾" : "▸"}
              </span> }} /></button>
            {memDetails && (
            <dl className="monitor-mem-meta">
              <dt>{t("Available")}</dt>
              <dd>
                {fmtBytes(mem.available)}
                {mem.availableSource === "fallback" && (
                  <span className="muted" title={t("Older kernel — fallback estimate")}> {t("(est.)")}</span>
                )}
              </dd>
              <dt>{t("Free")}</dt>
              <dd>{fmtBytes(mem.free)}</dd>
              <dt>{t("Buffers")}</dt>
              <dd>{fmtBytes(mem.buffers)}</dd>
              <dt>{t("Cached")}</dt>
              <dd>{fmtBytes(mem.cached)}</dd>
              <dt>{t("Dirty")}</dt>
              <dd>{fmtBytes(mem.dirty)}</dd>
              <dt>{t("Swap")}</dt>
              <dd>
                {fmtBytes(memSwapUsed)} / {fmtBytes(mem.swapTotal)}
              </dd>
            </dl>
            )}
          </>
        )}
      </MonitorSection>
      )}

      {/* ── CPU frequency ─────────────────────────────────────────────── */}
      {visible.cpufreq && (
        <MonitorSection
          title={t("CPU frequency")}
          summary={
            cpuFreqAvg !== null && !cpuFreqError ? (
              <span className="muted">{Math.round(cpuFreqAvg)} MHz avg</span>
            ) : undefined
          }
          action={
            <button
              type="button"
              className="ghost tiny"
              onClick={onOpenCpuCaps}
              title={t("CPU frequency limits")}
            >
              🔒 {t("Lock")}
            </button>
          }
        >
          {cpuFreqError ? (
            <p className="muted monitor-source-unavailable">
              {t("Not available on this device — the cpufreq nodes are not readable.")}</p>
          ) : cpuFreqNow && cpuFreqNow.length === 0 ? (
            <p className="muted">
              {t("This kernel exposes no per-core clock — some devices report it only per cluster, or not at all.")}</p>
          ) : (
            <>
              <StackedAreaChart
                series={cpuFreqSeries}
                max={cpuFreqMax}
                stacked={false}
                height={130}
                ticks={[0, 0.25, 0.5, 0.75, 1].map((f) => f * cpuFreqMax)}
                formatTick={(v) => `${Math.round(v)} MHz`}
                xLabels={WINDOW_LABELS}
                windowSec={WINDOW_SEC}
                sampleSec={sampleSec}
                emptyLabel={
                  coreCount > 0 && visibleCoreIndexes.length === 0
                    ? t("All curves are hidden")
                    : t("Waiting for the first reading…")
                }
              />
              <ChartLegend
                items={cores.map((_, i) => ({
                  label: `CPU${i + 1}`,
                  color: coreColor(i),
                  value: cpuFreqNowValue(i),
                  hidden: hiddenCores.has(i),
                }))}
                onToggle={toggleCore}
              />
            </>
          )}
        </MonitorSection>
      )}

      {/* ── DRAM frequency ────────────────────────────────────────────── */}
      {visible.cpufreq && (
        <MonitorSection
          title={t("DRAM frequency")}
          summary={
            dramFreqNow !== null && !dramFreqError ? (
              <span className="muted">
                {Math.round(dramFreqNow / 1_000_000)} MHz
              </span>
            ) : undefined
          }
          action={
            <button
              type="button"
              className="ghost tiny"
              onClick={onOpenDramCaps}
              title={t("DRAM frequency limits")}
            >
              🔒 {t("Lock")}
            </button>
          }
        >
          {dramFreqError ? (
            <p className="muted monitor-source-unavailable">
              {t("Not available on this device — no DRAM devfreq node was found.")}
            </p>
          ) : (
            <>
              <StackedAreaChart
                series={dramFreqSeries}
                max={dramFreqMax}
                stacked={false}
                height={110}
                ticks={[0, 0.25, 0.5, 0.75, 1].map((f) => f * dramFreqMax)}
                formatTick={(v) => `${Math.round(v)} MHz`}
                xLabels={WINDOW_LABELS}
                windowSec={WINDOW_SEC}
                sampleSec={sampleSec}
                emptyLabel={t("Waiting for the first reading…")}
              />
              <ChartLegend
                items={[
                  {
                    label: "DRAM",
                    color: DRAM_COLOR,
                    value:
                      dramFreqNow !== null
                        ? `${Math.round(dramFreqNow / 1_000_000)} MHz`
                        : "—",
                  },
                ]}
              />
            </>
          )}
        </MonitorSection>
      )}

      {/* ── Network ───────────────────────────────────────────────────── */}
      {visible.network && (
      <MonitorSection
        title={t("Network")}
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
            {t("Not available on this device — the network counters are not readable.")}</p>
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
              emptyLabel={
                netSeries.length === 0
                  ? t("All curves are hidden")
                  : t("Waiting for the second sample…")
              }
            />
            <ChartLegend
              items={[
                {
                  label: "Downloaded",
                  color: NET_COLORS.rx,
                  value: fmtRate(netNow?.rxRate ?? 0),
                  hidden: hiddenSeries.has("net:rx"),
                },
                {
                  label: "Uploaded",
                  color: NET_COLORS.tx,
                  value: fmtRate(netNow?.txRate ?? 0),
                  hidden: hiddenSeries.has("net:tx"),
                },
              ]}
              onToggle={(i) => toggleSeries(`net:${["rx", "tx"][i]}`)}
            />
            <p className="muted monitor-net-note">
              {t("Since start: ↓ {0} · ↑ {1}", {
                0: fmtDataSize(netTotals.rxBytes),
                1: fmtDataSize(netTotals.txBytes),
              })}
            </p>
          </>
        )}
      </MonitorSection>
      )}

      {/* ── Disk ──────────────────────────────────────────────────────── */}
      {visible.disk && (
      <MonitorSection
        title={t("Disk")}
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
            {t("Not available on this device — the disk counters are not readable.")}</p>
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
              emptyLabel={
                diskSeries.length === 0
                  ? t("All curves are hidden")
                  : t("Waiting for the second sample…")
              }
            />
            <ChartLegend
              items={[
                {
                  label: "Read",
                  color: DISK_COLORS.read,
                  value: fmtRate(diskNow?.readRate ?? 0),
                  hidden: hiddenSeries.has("disk:read"),
                },
                {
                  label: "Written",
                  color: DISK_COLORS.write,
                  value: fmtRate(diskNow?.writeRate ?? 0),
                  hidden: hiddenSeries.has("disk:write"),
                },
              ]}
              onToggle={(i) => toggleSeries(`disk:${["read", "write"][i]}`)}
            />
          </>
        )}
      </MonitorSection>
      )}

      {/* ── Power ──────────────────────────────────────────────────────── */}
      {visible.power && (
      <MonitorSection
        title={t("Power")}
        action={
          <button
            type="button"
            className={
              "monitor-charge-btn" +
              (chargingProbe?.selected?.enabled === false ? " is-paused" : "")
            }
            onClick={onOpenCharging}
            title={t("Pause or resume charging for an accurate power reading")}
          >
            <span aria-hidden="true">
              {chargingProbe?.selected?.enabled === false
                ? "▶"
                : chargingProbe?.selected?.enabled === true
                  ? "⏸"
                  : "🔌"}
            </span>
            {chargingProbe?.selected?.enabled === false
              ? t("Resume charging")
              : chargingProbe?.selected?.enabled === true
                ? t("Pause charging")
                : t("Charging control")}
          </button>
        }
        summary={
          (powerNow && !powerError) || batteryPct !== null ? (
            <span className="muted">
              {powerNow && !powerError ? fmtPower(powerNow.milliwatts) : null}
              {powerNow && !powerError && powerNow.status ? ` · ${powerNow.status}` : ""}
              {(!powerNow || powerError) && batteryPct !== null ? `${batteryPct}%` : ""}
            </span>
          ) : undefined
        }
      >
        {batteryPct !== null && (
          <div className="monitor-battery-row">
            <span className="monitor-battery-label">{t("Battery")}</span>
            <span className="monitor-battery-value">{batteryPct}%</span>
            {batteryDelta !== null && (
              <span
                className={
                  "monitor-battery-delta" +
                  (batteryDelta < 0
                    ? " is-down"
                    : batteryDelta > 0
                      ? " is-up"
                      : " is-flat")
                }
              >
                {batteryDelta > 0 ? "+" : ""}{batteryDelta}% {t("since start")}
              </span>
            )}
            {batteryStartPct !== null && (
              <span className="monitor-battery-meta">
                {t("started at {0}%", { 0: batteryStartPct })}
              </span>
            )}
            {batteryStatus && (
              <span className="monitor-battery-meta">{batteryStatus}</span>
            )}
          </div>
        )}
        {powerError ? (
          <p className="muted monitor-source-unavailable">
            {t("Not available on this device — no readable power sensor.")}</p>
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
              emptyLabel={
                powerSeries.length === 0
                  ? t("All curves are hidden")
                  : t("Waiting for the first reading…")
              }
            />
            <ChartLegend
              items={[
                {
                  label: "Power",
                  color: POWER_COLOR,
                  value: powerNow ? fmtPower(powerNow.milliwatts) : "—",
                  hidden: hiddenSeries.has("power:power"),
                },
              ]}
              onToggle={() => toggleSeries("power:power")}
            />
            <p className="muted monitor-power-note">
              {describePowerSource(powerSource, powerNow)}
            </p>
          </>
        )}
      </MonitorSection>
      )}

      {/* ── GPU utilisation ───────────────────────────────────────────── */}
      {visible.gpuutil && (
        <MonitorSection
          title={t("GPU utilisation")}
          summary={
            gpuNow?.util != null && !gpuError ? (
              <span className="muted">{Math.round(gpuNow.util)}%</span>
            ) : undefined
          }
        >
          {gpuError || (gpuSource && !gpuSource.utilPath) ? (
            <p className="muted monitor-source-unavailable">
              {gpuError
                ? "Not available on this device — the GPU nodes are not readable."
                : `Not available on this device — ${gpuSource?.label ?? "the GPU"} publishes a clock but no load figure.`}
            </p>
          ) : (
            <>
              <StackedAreaChart
                series={gpuUtilSeries}
                max={100}
                height={130}
                ticks={[0, 25, 50, 75, 100]}
                formatTick={(v) => `${Math.round(v)}%`}
                xLabels={WINDOW_LABELS}
                windowSec={WINDOW_SEC}
                sampleSec={sampleSec}
                emptyLabel={
                  gpuUtilSeries.length === 0
                    ? t("All curves are hidden")
                    : t("Waiting for the first reading…")
                }
              />
              <ChartLegend
                items={[
                  {
                    label: gpuSource?.label ?? "GPU",
                    color: GPU_COLOR,
                    value:
                      gpuNow?.util != null
                        ? `${Math.round(gpuNow.util)}%`
                        : "—",
                    hidden: hiddenSeries.has("gpuutil:gpuutil"),
                  },
                ]}
                onToggle={() => toggleSeries("gpuutil:gpuutil")}
              />
            </>
          )}
        </MonitorSection>
      )}

      {/* ── GPU frequency ─────────────────────────────────────────────── */}
      {visible.gpufreq && (
        <MonitorSection
          title={t("GPU frequency")}
          summary={
            gpuNow?.mhz != null && !gpuError ? (
              <span className="muted">{Math.round(gpuNow.mhz)} MHz</span>
            ) : undefined
          }
        >
          {gpuError || (gpuSource && !gpuSource.freqPath) ? (
            <p className="muted monitor-source-unavailable">
              {gpuError
                ? "Not available on this device — the GPU nodes are not readable."
                : `Not available on this device — ${gpuSource?.label ?? "the GPU"} publishes no clock node.`}
            </p>
          ) : (
            <>
              <StackedAreaChart
                series={gpuFreqSeries}
                max={gpuFreqMax}
                height={130}
                ticks={[0, 0.25, 0.5, 0.75, 1].map((f) => f * gpuFreqMax)}
                formatTick={(v) => `${Math.round(v)} MHz`}
                xLabels={WINDOW_LABELS}
                windowSec={WINDOW_SEC}
                sampleSec={sampleSec}
                emptyLabel={
                  gpuFreqSeries.length === 0
                    ? t("All curves are hidden")
                    : t("Waiting for the first reading…")
                }
              />
              <ChartLegend
                items={[
                  {
                    label: gpuSource?.label ?? "GPU",
                    color: GPU_COLOR,
                    value:
                      gpuNow?.mhz != null
                        ? `${Math.round(gpuNow.mhz)} MHz`
                        : "—",
                    hidden: hiddenSeries.has("gpufreq:gpufreq"),
                  },
                ]}
                onToggle={() => toggleSeries("gpufreq:gpufreq")}
              />
            </>
          )}
        </MonitorSection>
      )}

      {/* ── DRAM bandwidth ────────────────────────────────────────────── */}
      {visible.drambw && (
        <MonitorSection
          title={t("DRAM bandwidth")}
          summary={
            dramBwNow && !dramBwError ? (
              <span className="muted">
                {Math.round(dramBwNow.mbps)} MB/s
                {dramBwNow.load !== null
                  ? ` · ${Math.round(dramBwNow.load)}%`
                  : ""}
              </span>
            ) : undefined
          }
        >
          {dramBwError ? (
            <p className="muted monitor-source-unavailable">
              {t("Not available on this device — no DRAM bandwidth devfreq node was found.")}
            </p>
          ) : (
            <>
              <StackedAreaChart
                series={dramBwSeries}
                max={dramBwMax}
                stacked={false}
                height={110}
                ticks={[0, 0.25, 0.5, 0.75, 1].map((f) => f * dramBwMax)}
                formatTick={(v) => `${Math.round(v)} MB/s`}
                xLabels={WINDOW_LABELS}
                windowSec={WINDOW_SEC}
                sampleSec={sampleSec}
                emptyLabel={t("Waiting for the first reading…")}
              />
              <ChartLegend
                items={[
                  {
                    label: dramBwNow?.name ?? "DRAM",
                    color: DRAM_BW_COLOR,
                    value: dramBwNow
                      ? `${Math.round(dramBwNow.mbps)} MB/s${
                          dramBwNow.load !== null
                            ? ` · ${Math.round(dramBwNow.load)}%`
                            : ""
                        }`
                      : "—",
                  },
                ]}
              />
            </>
          )}
        </MonitorSection>
      )}

      {/* ── NPU ───────────────────────────────────────────────────────── */}
      {visible.npu && (
        <MonitorSection
          title={t("NPU")}
          summary={
            npuNow && !npuError ? (
              <span className="muted">
                {Math.round(npuNow.mhz)} MHz
                {npuNow.util !== null ? ` · ${Math.round(npuNow.util)}%` : ""}
              </span>
            ) : undefined
          }
        >
          {npuError ? (
            <p className="muted monitor-source-unavailable">
              {t("Not available on this device — no NPU devfreq node was found.")}
            </p>
          ) : (
            <>
              <StackedAreaChart
                series={npuFreqSeries}
                max={npuFreqMax}
                stacked={false}
                height={110}
                ticks={[0, 0.25, 0.5, 0.75, 1].map((f) => f * npuFreqMax)}
                formatTick={(v) => `${Math.round(v)} MHz`}
                xLabels={WINDOW_LABELS}
                windowSec={WINDOW_SEC}
                sampleSec={sampleSec}
                emptyLabel={t("Waiting for the first reading…")}
              />
              <ChartLegend
                items={[
                  {
                    label: npuNow?.info.name ?? "NPU",
                    color: NPU_COLOR,
                    value: npuNow
                      ? `${Math.round(npuNow.mhz)} MHz${
                          npuNow.util !== null
                            ? ` · ${Math.round(npuNow.util)}%`
                            : ""
                        }`
                      : "—",
                  },
                ]}
              />
              {npuNow && npuNow.util !== null && npuUtilHistory.length > 0 && (
                <>
                  <StackedAreaChart
                    series={npuUtilSeries}
                    max={100}
                    stacked={false}
                    height={80}
                    ticks={[0, 25, 50, 75, 100]}
                    formatTick={(v) => `${Math.round(v)}%`}
                    xLabels={WINDOW_LABELS}
                    windowSec={WINDOW_SEC}
                    sampleSec={sampleSec}
                    emptyLabel={t("Waiting for the first reading…")}
                  />
                  <ChartLegend
                    items={[
                      {
                        label: t("NPU utilisation"),
                        color: NPU_COLOR,
                        value: `${Math.round(npuNow.util)}%`,
                      },
                    ]}
                  />
                </>
              )}
            </>
          )}
        </MonitorSection>
      )}

      {/* ── Temperature ───────────────────────────────────────────────── */}
      {visible.temp && (
        <MonitorSection
          title={`Temperature${tempNow?.length ? ` (${tempNow.length})` : ""}`}
          summary={
            hottest && !tempError ? (
              <span className="muted">
                {hottest.celsius.toFixed(1)} °C hottest · {hottest.type}
              </span>
            ) : undefined
          }
        >
          {tempError ? (
            <p className="muted monitor-source-unavailable">
              {t("Not available on this device — the thermal zones are not readable.")}</p>
          ) : tempNow && tempNow.length === 0 ? (
            <p className="muted">
              {t("This device exposes no thermal zones to the shell user.")}</p>
          ) : (
            <>
              <StackedAreaChart
                series={tempSeries}
                max={tempMax}
                stacked={false}
                height={130}
                ticks={[0, 0.25, 0.5, 0.75, 1].map((f) => f * tempMax)}
                formatTick={(v) => `${Math.round(v)}°`}
                xLabels={WINDOW_LABELS}
                windowSec={WINDOW_SEC}
                sampleSec={sampleSec}
                emptyLabel={
                  presentTempCats.length > 0 && visibleTempCats.length === 0
                    ? t("All curves are hidden")
                    : t("Waiting for the first reading…")
                }
              />
              <ChartLegend
                items={presentTempCats.map((c) => {
                  const read = tempGroups
                    .find((g) => g.cat.key === c.key)
                    ?.zones.reduce((m, z) => (m === null || z.celsius > m.celsius ? z : m), null as null | TempZone);
                  return {
                    label: c.label,
                    color: c.color,
                    value: read ? `${read.celsius.toFixed(1)} °C` : "—",
                    hidden: hiddenTempCats.has(c.key),
                  };
                })}
                onToggle={(i) => toggleTempCat(presentTempCats[i].key)}
              />
              {/* Every zone, not just the categories: a phone names them
                  after the part that is hot, and that name is the
                  interesting part. */}
              <dl className="monitor-temp-zones">
                {tempGroups.map((g) => (
                  <Fragment key={g.cat.key}>
                    <div className="monitor-temp-group">
                      <span className="monitor-temp-group-name">
                        <span
                          className="monitor-temp-dot"
                          style={{ background: g.cat.color }}
                          aria-hidden="true"
                        />
                        {g.cat.label}
                      </span>
                      <span className="monitor-temp-group-value">
                        {g.hottest !== null ? `${g.hottest.toFixed(1)} °C` : "—"}
                      </span>
                    </div>
                    {g.zones.map((z, i) => (
                      <div key={`${z.type}-${i}`} className="monitor-temp-zone">
                        <dt>{z.type}</dt>
                        <dd>{z.celsius.toFixed(1)} °C</dd>
                      </div>
                    ))}
                  </Fragment>
                ))}
              </dl>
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
  const { t } = useI18n();
  return (
    <div className="monitor-procs">
      <div className="monitor-procs-toolbar">
        <input
          type="search"
          placeholder={t("Filter by name, user, or PID…")}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <span className="muted">
          {t("{0} process{1?}", { 0: procs.length, 1: procs.length === 1 ? "" : "es" })}
        </span>
      </div>
      <div className="monitor-procs-table-wrap">
        <table className="monitor-procs-table">
          <thead>
            <tr>
              <SortHeader field="pid" current={sort} onClick={onSortChange} align="right">PID</SortHeader>
              <SortHeader field="name" current={sort} onClick={onSortChange}>{t("Name")}</SortHeader>
              <SortHeader field="name" current={sort} onClick={onSortChange}>{t("User")}</SortHeader>
              <SortHeader field="cpu" current={sort} onClick={onSortChange} align="right">{t("CPU %")}</SortHeader>
              <SortHeader field="mem" current={sort} onClick={onSortChange} align="right">{t("MEM %")}</SortHeader>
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
  if (dims.has("network")) {
    header.push("net_rx_bps", "net_tx_bps", "net_rx_total_bytes", "net_tx_total_bytes");
  }
  if (dims.has("disk")) header.push("disk_read_bps", "disk_write_bps");
  if (dims.has("power")) {
    header.push("power_mw", "battery_pct", "battery_delta_pct");
  }
  if (dims.has("cpufreq")) {
    for (let i = 0; i < cores; i++) header.push(`cpu${i}_mhz`);
  }
  if (dims.has("gpu")) header.push("gpu_util_pct", "gpu_mhz");
  /**
   * Temperatures get one column per component, but only for components
   * this device actually reports — a device with no battery sensor
   * should not hand out an empty column forever. The set is read from
   * the log, so the header and the rows always agree.
   */
  const tempKeys = dims.has("temp")
    ? TEMP_CATS.filter((c) => samples.some((s) => s.temp?.[c.key] != null))
    : [];
  if (tempKeys.length) {
    header.push("temp_max_c");
    for (const c of tempKeys) header.push(`temp_${c.key}_c`);
  }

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
      row.push(
        cell(s.net?.rxRate, 0),
        cell(s.net?.txRate, 0),
        cell(s.netTotal?.rxBytes, 0),
        cell(s.netTotal?.txBytes, 0),
      );
    }
    if (dims.has("disk")) {
      row.push(cell(s.disk?.readRate, 0), cell(s.disk?.writeRate, 0));
    }
    if (dims.has("power")) {
      row.push(cell(s.powerMw, 0), cell(s.batteryPct, 1), cell(s.batteryDeltaPct, 1));
    }
    if (dims.has("cpufreq")) {
      for (let i = 0; i < cores; i++) row.push(cell(s.cpuFreq?.[i] ?? null, 0));
    }
    if (dims.has("gpu")) {
      row.push(cell(s.gpu?.util ?? null, 1), cell(s.gpu?.mhz ?? null, 0));
    }
    if (tempKeys.length) {
      const t = s.temp;
      const vals = tempKeys.map((c) => t?.[c.key] ?? null);
      const max = vals.reduce<number | null>(
        (m, v) => (v === null ? m : m === null ? v : Math.max(m, v)),
        null,
      );
      row.push(cell(max, 1));
      for (const v of vals) row.push(cell(v, 1));
    }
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
      o.network = s.net
        ? {
            rx_bps: s.net.rxRate,
            tx_bps: s.net.txRate,
            rx_total_bytes: s.netTotal?.rxBytes ?? null,
            tx_total_bytes: s.netTotal?.txBytes ?? null,
          }
        : null;
    }
    if (dims.has("disk")) {
      o.disk = s.disk ? { read_bps: s.disk.readRate, write_bps: s.disk.writeRate } : null;
    }
    if (dims.has("power")) {
      o.power_mw = s.powerMw;
      o.battery_pct = s.batteryPct;
      o.battery_delta_pct = s.batteryDeltaPct;
    }
    if (dims.has("cpufreq")) o.cpu_freq_mhz = s.cpuFreq;
    if (dims.has("gpu")) {
      o.gpu = s.gpu
        ? { util_pct: round1(s.gpu.util), mhz: s.gpu.mhz }
        : null;
    }
    if (dims.has("temp")) o.temp_c = s.temp ?? null;
    return o;
  });
  return JSON.stringify(out, null, 2);
}

/**
 * The collect/show matrix.
 *
 * These are two different questions and they were being answered by one
 * checkbox. Collect decides what the device is asked for — turning the
 * GPU off stops the sysfs reads entirely, which is the point on a phone
 * where they need root. Show decides what is drawn. Showing something
 * always records it, so the Show box is disabled while its Collect box
 * is off, and turning Collect off clears Show.
 */
function CollectDialog({
  collect,
  show,
  onCollect,
  onShow,
  onClose,
}: {
  collect: Record<MetricKey, boolean>;
  show: Record<MetricKey, boolean>;
  onCollect: (key: MetricKey, on: boolean) => void;
  onShow: (key: MetricKey, on: boolean) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const collected = METRIC_KEYS.filter((k) => collect[k]).length;
  const shown = METRIC_KEYS.filter((k) => show[k]).length;

  /** A group checkbox switches all of its members at once. */
  function toggleGroup(group: MetricKey[], kind: "collect" | "show", on: boolean) {
    for (const key of group) {
      if (kind === "collect") onCollect(key, on);
      else onShow(key, on);
    }
  }

  /** A checkbox that shows "some of these are on" as a dash. */
  const tri = (all: boolean, some: boolean) => (el: HTMLInputElement | null) => {
    if (el) el.indeterminate = some && !all;
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sm-collect-title"
    >
      <div
        className="modal-window sm-settings"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-titlebar">
          <span className="modal-title-icon" aria-hidden="true">⚙</span>
          <span id="sm-collect-title" className="modal-title">
            {t("System Monitor settings")}</span>
          <button
            type="button"
            className="window-ctrl window-ctrl-close modal-close"
            onClick={onClose}
            aria-label={t("Close")}
          />
        </div>

        <div className="modal-body sm-settings-body">
          <p className="sm-settings-lede">
            <Trans id="{0} is what the device is asked for; turning a metric off stops the read. {1} is what is drawn — showing always records, so a chart can stay hidden while its data still goes into the export." values={{ 0: <strong>{t("Collect")}</strong>, 1: <strong>{t("Show")}</strong> }} /></p>

          <div className="sm-set-columns" aria-hidden="true">
            <span />
            <span>{t("Collect")}</span>
            <span>{t("Show")}</span>
          </div>

          {METRIC_GROUPS.map((g) => {
            const allC = g.metrics.every((k) => collect[k]);
            const someC = g.metrics.some((k) => collect[k]);
            const allS = g.metrics.every((k) => show[k]);
            const someS = g.metrics.some((k) => show[k]);
            return (
              <section key={g.label} className="sm-set-group">
                <div className="sm-set-head">
                  <h4>{t(g.label)}</h4>
                  <input
                    type="checkbox"
                    className="sm-check"
                    checked={allC}
                    ref={tri(allC, someC)}
                    onChange={(e) =>
                      toggleGroup(g.metrics, "collect", e.target.checked)
                    }
                    aria-label={`Collect all of ${g.label}`}
                    title={
                      allC
                        ? `Stop collecting ${g.label.toLowerCase()}`
                        : `Collect all of ${g.label.toLowerCase()}`
                    }
                  />
                  <input
                    type="checkbox"
                    className="sm-check"
                    checked={allS}
                    disabled={!someC}
                    ref={tri(allS, someS && someC)}
                    onChange={(e) =>
                      toggleGroup(g.metrics, "show", e.target.checked)
                    }
                    aria-label={`Show all of ${g.label}`}
                    title={
                      someC
                        ? `Show all of ${g.label.toLowerCase()}`
                        : t("Nothing in {0} is collected", { 0: t(g.label).toLowerCase() })
                    }
                  />
                </div>

                {g.metrics.map((key) => {
                  const m = METRICS.find((x) => x.key === key)!;
                  return (
                    <div key={key} className="sm-set-row">
                      <span className="sm-set-text">
                        <span className="sm-set-label">{t(m.label)}</span>
                        <span className="sm-set-hint">{t(m.hint)}</span>
                      </span>
                      <input
                        type="checkbox"
                        className="sm-check"
                        checked={collect[key]}
                        onChange={(e) => onCollect(key, e.target.checked)}
                        aria-label={`${t("Collect")} ${t(m.label)}`}
                      />
                      <input
                        type="checkbox"
                        className="sm-check"
                        checked={show[key]}
                        disabled={!collect[key]}
                        onChange={(e) => onShow(key, e.target.checked)}
                        aria-label={`Show ${m.label}`}
                      />
                    </div>
                  );
                })}
              </section>
            );
          })}

        </div>

        <div className="modal-foot">
          <span className="sm-settings-foot">
            {t("{0} of {1} collected · {2} shown", { 0: collected, 1: METRIC_KEYS.length, 2: shown })}</span>
          <button type="button" className="primary" onClick={onClose}>
            {t("Done")}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * The export sheet: which dimensions, how far back, and in what shape.
 *
 * The range defaults to the whole session — that is what people mean by
 * "export what you have recorded" — and the shorter spans exist so a
 * long session can be sliced without editing the file afterwards.
 */
function ExportDialog({
  log,
  collected,
  onClose,
}: {
  log: LogSample[];
  collected: Record<MetricKey, boolean>;
  onClose: () => void;
}) {
  const { t } = useI18n();
  /**
   * Only dimensions that were actually collected are offered: a column
   * of blanks is not an export, it is a hint that the data is missing.
   */
  const available = EXPORT_DIMS.filter((d) =>
    EXPORT_DIM_SOURCE[d.key].some((k) => collected[k]),
  );
  const [dims, setDims] = useState<Record<ExportDim, boolean>>({
    cpu: true,
    memory: true,
    network: true,
    disk: true,
    power: true,
    cpufreq: true,
    gpu: true,
    temp: true,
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
  const anyDim = available.some((d) => dims[d.key]);
  const canExport = picked.length > 0 && anyDim;

  function doExport() {
    const set = new Set(available.filter((d) => dims[d.key]).map((d) => d.key));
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
            {t("Export recorded data")}</span>
          <button
            type="button"
            className="window-ctrl window-ctrl-close modal-close"
            onClick={onClose}
            aria-label={t("Close")}
          />
        </div>

        <div className="modal-body">
          <p className="sm-export-lede">
            {log.length === 0 ? (
              <>{t("Nothing has been recorded yet — the first sample arrives on the next refresh.")}</>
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
            <div className="sm-export-group-title">{t("Dimensions")}</div>
            {available.map((d) => (
              <label key={d.key} className="sm-export-dim">
                <input
                  type="checkbox"
                  className="sm-check"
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
            <div className="sm-export-group-title">{t("Range")}</div>
            <div className="sm-export-row">
              <select
                value={range}
                onChange={(e) => setRange(e.target.value)}
                aria-label={t("How far back to export")}
              >
                <option value="all">
                  Everything recorded ({fmtDuration(spanSec)})
                </option>
                <option value="60">{t("Last minute")}</option>
                <option value="300">{t("Last 5 minutes")}</option>
                <option value="900">{t("Last 15 minutes")}</option>
                <option value="3600">{t("Last hour")}</option>
              </select>
              <span className="muted sm-export-count">
                {picked.length} sample{picked.length === 1 ? "" : "s"}
                {picked.length > 0 && ` · ${fmtDuration(pickedSec)}`}
              </span>
            </div>
          </div>

          <div className="sm-export-group">
            <div className="sm-export-group-title">{t("Format")}</div>
            <div className="monitor-seg" role="group" aria-label={t("Export format")}>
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
              {(format === "csv" ? t("One row per sample, one column per reading — opens in a spreadsheet.") : t("The same rows as nested objects; a missing reading is null, not zero."))}
            </p>
          </div>
        </div>

        <div className="modal-foot">
          <button type="button" className="ghost" onClick={onClose}>
            {t("Cancel")}</button>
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
            {t("Export")}</button>
        </div>
      </div>
    </div>
  );
}
