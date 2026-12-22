/**
 * Built-in benchmark presets for the Terminal sidebar's Scripts tab.
 *
 * Each preset describes:
 *   • the Android arm64 binaries it needs (downloaded from /benchmarks/ and
 *     pushed to /data/local/tmp/webadb/bench on first use),
 *   • the fields shown in the configuration dialog, and
 *   • the shell command injected into the active PTY.
 *
 * Binaries are Android NDK builds from the Benchkit project and
 * davidBar-On/android-iperf3; see public/benchmarks/README.md for sources.
 */

export const BENCH_DIR = "/data/local/tmp/webadb/bench";

export type BenchmarkFieldType = "number" | "select" | "text";

export interface BenchmarkField {
  key: string;
  /** English source string; the dialog passes it through t(). */
  label: string;
  type: BenchmarkFieldType;
  defaultValue: string;
  min?: number;
  max?: number;
  step?: number;
  /** For select fields: value + English label (translated by the dialog). */
  options?: { value: string; label: string }[];
  hint?: string;
}

export interface BenchmarkBinary {
  /** File name under public/benchmarks/ and in BENCH_DIR. */
  file: string;
}

export interface BenchmarkDef {
  id: string;
  title: string;
  icon: string;
  /** Short category badge, e.g. CPU / MEM / IO / NET / NPU. */
  tag: string;
  description: string;
  /** Tool name shown in the dialog, e.g. "sysbench 1.0". */
  tool: string;
  binaries: BenchmarkBinary[];
  fields: BenchmarkField[];
  buildCommand(values: Record<string, string>): string;
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function intValue(
  values: Record<string, string>,
  key: string,
  fallback: number,
  min = 1,
  max = 1_000_000,
): number {
  const n = Number(values[key]);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

function textValue(
  values: Record<string, string>,
  key: string,
  fallback: string,
): string {
  const v = (values[key] ?? "").trim();
  return v || fallback;
}

function selectValue(
  values: Record<string, string>,
  key: string,
  allowed: string[],
  fallback: string,
): string {
  const v = values[key] ?? "";
  return allowed.includes(v) ? v : fallback;
}

const SYSBENCH: BenchmarkBinary = { file: "sysbench" };
const COREMARK: BenchmarkBinary = { file: "coremark" };
const FIO: BenchmarkBinary = { file: "fio" };
const IPERF3: BenchmarkBinary = { file: "iperf3" };

export const BENCHMARKS: BenchmarkDef[] = [
  {
    id: "cpu-sysbench",
    title: "CPU — sysbench",
    icon: "⚡",
    tag: "CPU",
    description:
      "Multi-threaded CPU benchmark. Pick the thread count and prime limit to control how much load you put on the big/little cores.",
    tool: "sysbench 1.0 (CPU)",
    binaries: [SYSBENCH],
    fields: [
      {
        key: "threads",
        label: "Threads (0 = all cores)",
        type: "number",
        defaultValue: "0",
        min: 0,
        max: 256,
        hint: "0 detects the online CPU count from /proc/cpuinfo.",
      },
      {
        key: "prime",
        label: "Max prime",
        type: "number",
        defaultValue: "10000",
        min: 100,
        max: 10000000,
        hint: "Higher values make each CPU event heavier.",
      },
      {
        key: "duration",
        label: "Duration (seconds)",
        type: "number",
        defaultValue: "30",
        min: 1,
        max: 3600,
      },
    ],
    buildCommand(values) {
      const threads = intValue(values, "threads", 0, 0, 256);
      const prime = intValue(values, "prime", 10000, 100, 10_000_000);
      const duration = intValue(values, "duration", 30, 1, 3600);
      return (
        `cd ${BENCH_DIR} && ` +
        `T=${threads}; [ "$T" -le 0 ] && T=$(grep -c '^processor' /proc/cpuinfo); ` +
        `[ "$T" -gt 0 ] || T=1; ` +
        `echo "[bench] sysbench CPU: threads=$T max-prime=${prime} time=${duration}s"; ` +
        `./sysbench cpu --threads=$T --cpu-max-prime=${prime} --time=${duration} run`
      );
    },
  },
  {
    id: "cpu-coremark",
    title: "CPU — CoreMark",
    icon: "🧮",
    tag: "CPU",
    description:
      "Classic single-core CoreMark score. Quick sanity check; use sysbench for multi-core and load testing.",
    tool: "CoreMark",
    binaries: [COREMARK],
    fields: [],
    buildCommand() {
      return (
        `cd ${BENCH_DIR} && ` +
        `echo "[bench] CoreMark (single core)"; ./coremark`
      );
    },
  },
  {
    id: "memory-sysbench",
    title: "Memory — sysbench",
    icon: "🧠",
    tag: "MEM",
    description:
      "Memory bandwidth benchmark. Choose block size, total size, access pattern and read/write operation.",
    tool: "sysbench 1.0 (memory)",
    binaries: [SYSBENCH],
    fields: [
      {
        key: "threads",
        label: "Threads",
        type: "number",
        defaultValue: "1",
        min: 1,
        max: 256,
      },
      {
        key: "block",
        label: "Block size",
        type: "text",
        defaultValue: "1M",
        hint: "Examples: 64K, 1M, 16M.",
      },
      {
        key: "total",
        label: "Total size",
        type: "text",
        defaultValue: "256M",
        hint: "Keep this below free RAM; 256M–1G is usually safe.",
      },
      {
        key: "mode",
        label: "Access mode",
        type: "select",
        defaultValue: "seq",
        options: [
          { value: "seq", label: "Sequential" },
          { value: "rnd", label: "Random" },
        ],
      },
      {
        key: "oper",
        label: "Operation",
        type: "select",
        defaultValue: "read",
        options: [
          { value: "read", label: "Read" },
          { value: "write", label: "Write" },
          { value: "none", label: "None (pointer chase)" },
        ],
      },
      {
        key: "duration",
        label: "Duration (seconds)",
        type: "number",
        defaultValue: "30",
        min: 1,
        max: 3600,
      },
    ],
    buildCommand(values) {
      const threads = intValue(values, "threads", 1, 1, 256);
      const block = shellQuote(textValue(values, "block", "1M"));
      const total = shellQuote(textValue(values, "total", "256M"));
      const mode = selectValue(values, "mode", ["seq", "rnd"], "seq");
      const oper = selectValue(values, "oper", ["read", "write", "none"], "read");
      const duration = intValue(values, "duration", 30, 1, 3600);
      return (
        `cd ${BENCH_DIR} && ` +
        `echo "[bench] sysbench memory: threads=${threads} block=${block} total=${total} mode=${mode} op=${oper} time=${duration}s"; ` +
        `./sysbench memory --threads=${threads} --memory-block-size=${block} ` +
        `--memory-total-size=${total} --memory-access-mode=${mode} ` +
        `--memory-oper=${oper} --time=${duration} run`
      );
    },
  },
  {
    id: "storage-fio",
    title: "Storage — fio",
    icon: "💾",
    tag: "IO",
    description:
      "Flexible I/O benchmark. Writes a temporary test file, runs the selected pattern, then removes it.",
    tool: "fio",
    binaries: [FIO],
    fields: [
      {
        key: "target",
        label: "Test file",
        type: "text",
        defaultValue: `${BENCH_DIR}/fio-test`,
        hint: "Use a path on the storage you want to test, e.g. /data/local/tmp/... or /sdcard/...",
      },
      {
        key: "size",
        label: "File size",
        type: "text",
        defaultValue: "256M",
      },
      {
        key: "runtime",
        label: "Runtime (seconds)",
        type: "number",
        defaultValue: "30",
        min: 1,
        max: 3600,
      },
      {
        key: "rw",
        label: "Pattern",
        type: "select",
        defaultValue: "randread",
        options: [
          { value: "randread", label: "Random read" },
          { value: "randwrite", label: "Random write" },
          { value: "read", label: "Sequential read" },
          { value: "write", label: "Sequential write" },
          { value: "randrw", label: "Random read/write" },
        ],
      },
      {
        key: "bs",
        label: "Block size",
        type: "text",
        defaultValue: "4k",
        hint: "Examples: 4k, 64k, 1M.",
      },
      {
        key: "jobs",
        label: "Jobs",
        type: "number",
        defaultValue: "1",
        min: 1,
        max: 64,
      },
      {
        key: "iodepth",
        label: "I/O depth",
        type: "number",
        defaultValue: "16",
        min: 1,
        max: 256,
      },
      {
        key: "ioengine",
        label: "I/O engine",
        type: "select",
        defaultValue: "psync",
        options: [
          { value: "psync", label: "psync (safe)" },
          { value: "libaio", label: "libaio (if supported)" },
        ],
      },
    ],
    buildCommand(values) {
      const target = shellQuote(textValue(values, "target", `${BENCH_DIR}/fio-test`));
      const size = shellQuote(textValue(values, "size", "256M"));
      const runtime = intValue(values, "runtime", 30, 1, 3600);
      const rw = selectValue(
        values,
        "rw",
        ["randread", "randwrite", "read", "write", "randrw"],
        "randread",
      );
      const bs = shellQuote(textValue(values, "bs", "4k"));
      const jobs = intValue(values, "jobs", 1, 1, 64);
      const iodepth = intValue(values, "iodepth", 16, 1, 256);
      const ioengine = selectValue(values, "ioengine", ["psync", "libaio"], "psync");
      return (
        `cd ${BENCH_DIR} && ` +
        `ln -sf /system/lib64/libz.so ./libz.so.1 2>/dev/null || ln -sf /vendor/lib64/libz.so ./libz.so.1 2>/dev/null; ` +
        `echo "[bench] fio: rw=${rw} bs=${bs} size=${size} jobs=${jobs} iodepth=${iodepth} engine=${ioengine} time=${runtime}s"; ` +
        `LD_LIBRARY_PATH=${BENCH_DIR} ./fio --name=webadb-bench --filename=${target} ` +
        `--size=${size} --time_based --runtime=${runtime} --rw=${rw} --bs=${bs} ` +
        `--numjobs=${jobs} --iodepth=${iodepth} --ioengine=${ioengine} ` +
        `--group_reporting --unlink=1`
      );
    },
  },
  {
    id: "network-iperf3",
    title: "Network — iperf3",
    icon: "🌐",
    tag: "NET",
    description:
      "TCP throughput test against an iperf3 server. Measures upload, download or bidirectional bandwidth.",
    tool: "iperf3",
    binaries: [IPERF3],
    fields: [
      {
        key: "server",
        label: "Server",
        type: "text",
        defaultValue: "iperf.he.net",
        hint: "Public server; change it if unreachable or use your own iperf3 -s host.",
      },
      {
        key: "port",
        label: "Port",
        type: "number",
        defaultValue: "5201",
        min: 1,
        max: 65535,
      },
      {
        key: "duration",
        label: "Duration (seconds)",
        type: "number",
        defaultValue: "10",
        min: 1,
        max: 3600,
      },
      {
        key: "direction",
        label: "Direction",
        type: "select",
        defaultValue: "upload",
        options: [
          { value: "upload", label: "Upload (device → server)" },
          { value: "download", label: "Download (server → device)" },
          { value: "bidirectional", label: "Bidirectional" },
        ],
      },
      {
        key: "streams",
        label: "Parallel streams",
        type: "number",
        defaultValue: "1",
        min: 1,
        max: 64,
      },
    ],
    buildCommand(values) {
      const server = shellQuote(textValue(values, "server", "iperf.he.net"));
      const port = intValue(values, "port", 5201, 1, 65535);
      const duration = intValue(values, "duration", 10, 1, 3600);
      const streams = intValue(values, "streams", 1, 1, 64);
      const direction = selectValue(
        values,
        "direction",
        ["upload", "download", "bidirectional"],
        "upload",
      );
      const extra =
        direction === "download"
          ? " -R"
          : direction === "bidirectional"
            ? " --bidir"
            : "";
      return (
        `cd ${BENCH_DIR} && ` +
        `echo "[bench] iperf3: server=${server} port=${port} time=${duration}s streams=${streams} direction=${direction}"; ` +
        `./iperf3 -c ${server} -p ${port} -t ${duration} -P ${streams}${extra}`
      );
    },
  },
  {
    id: "npu-sysmon",
    title: "NPU — Qualcomm sysMonApp",
    icon: "🧬",
    tag: "NPU",
    description:
      "Qualcomm Hexagon DSP/NPU profiler. Uses sysMonApp from the Hexagon SDK; upload it to the bench folder first if it is not already on the device.",
    tool: "sysMonApp (Hexagon SDK)",
    binaries: [],
    fields: [
      {
        key: "target",
        label: "Target",
        type: "select",
        defaultValue: "npu",
        options: [
          { value: "npu", label: "NPU" },
          { value: "cdsp", label: "CDSP" },
          { value: "adsp", label: "ADSP" },
          { value: "sdsp", label: "SDSP" },
        ],
      },
      {
        key: "duration",
        label: "Duration (seconds)",
        type: "number",
        defaultValue: "10",
        min: 1,
        max: 3600,
      },
    ],
    buildCommand(values) {
      const target = selectValue(
        values,
        "target",
        ["npu", "cdsp", "adsp", "sdsp"],
        "npu",
      );
      const duration = intValue(values, "duration", 10, 1, 3600);
      return (
        `BIN=""; for p in ${BENCH_DIR}/sysMonApp /data/local/tmp/sysMonApp ` +
        `/data/sysMonApp /vendor/bin/sysMonApp /system/bin/sysMonApp; do ` +
        `[ -x "$p" ] && BIN="$p" && break; done; ` +
        `if [ -z "$BIN" ]; then ` +
        `echo "[bench] sysMonApp not found."; ` +
        `echo "Push sysMonApp from the Hexagon SDK (tools/utils/sysmon) to ${BENCH_DIR}/sysMonApp, chmod 755, then run again."; ` +
        `else echo "[bench] sysMonApp: target=${target} duration=${duration}s"; ` +
        `"$BIN" profiler --q6 ${target} --duration ${duration}; fi`
      );
    },
  },
];

export function getBenchmark(id: string): BenchmarkDef | undefined {
  return BENCHMARKS.find((b) => b.id === id);
}
