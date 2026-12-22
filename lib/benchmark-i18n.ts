"use client";

/**
 * Static translation lookup for the benchmark catalogue.
 *
 * The i18n scanner only accepts literal t("...") call sites, so the
 * catalogue's dynamic labels go through this map instead of t(variable).
 */

import type { Vars } from "@/lib/i18n/translate";

type Translate = (key: string, vars?: Vars) => string;

const BENCH_TEXT: Record<string, (t: Translate) => string> = {
  "CPU — sysbench": (t) => t("CPU — sysbench"),
  "CPU — CoreMark": (t) => t("CPU — CoreMark"),
  "Memory — sysbench": (t) => t("Memory — sysbench"),
  "Storage — fio": (t) => t("Storage — fio"),
  "Network — iperf3": (t) => t("Network — iperf3"),
  "NPU — Qualcomm sysMonApp": (t) => t("NPU — Qualcomm sysMonApp"),
  "Multi-threaded CPU benchmark. Pick the thread count and prime limit to control how much load you put on the big/little cores.": (t) => t("Multi-threaded CPU benchmark. Pick the thread count and prime limit to control how much load you put on the big/little cores."),
  "Classic single-core CoreMark score. Quick sanity check; use sysbench for multi-core and load testing.": (t) => t("Classic single-core CoreMark score. Quick sanity check; use sysbench for multi-core and load testing."),
  "Memory bandwidth benchmark. Choose block size, total size, access pattern and read/write operation.": (t) => t("Memory bandwidth benchmark. Choose block size, total size, access pattern and read/write operation."),
  "Flexible I/O benchmark. Writes a temporary test file, runs the selected pattern, then removes it.": (t) => t("Flexible I/O benchmark. Writes a temporary test file, runs the selected pattern, then removes it."),
  "TCP throughput test against an iperf3 server. Measures upload, download or bidirectional bandwidth.": (t) => t("TCP throughput test against an iperf3 server. Measures upload, download or bidirectional bandwidth."),
  "Qualcomm Hexagon DSP/NPU profiler. Uses sysMonApp from the Hexagon SDK; upload it to the bench folder first if it is not already on the device.": (t) => t("Qualcomm Hexagon DSP/NPU profiler. Uses sysMonApp from the Hexagon SDK; upload it to the bench folder first if it is not already on the device."),
  "Threads (0 = all cores)": (t) => t("Threads (0 = all cores)"),
  "Max prime": (t) => t("Max prime"),
  "Duration (seconds)": (t) => t("Duration (seconds)"),
  "Threads": (t) => t("Threads"),
  "Block size": (t) => t("Block size"),
  "Total size": (t) => t("Total size"),
  "Access mode": (t) => t("Access mode"),
  "Operation": (t) => t("Operation"),
  "Test file": (t) => t("Test file"),
  "File size": (t) => t("File size"),
  "Runtime (seconds)": (t) => t("Runtime (seconds)"),
  "Pattern": (t) => t("Pattern"),
  "Jobs": (t) => t("Jobs"),
  "I/O depth": (t) => t("I/O depth"),
  "I/O engine": (t) => t("I/O engine"),
  "Server": (t) => t("Server"),
  "Port": (t) => t("Port"),
  "Direction": (t) => t("Direction"),
  "Parallel streams": (t) => t("Parallel streams"),
  "Target": (t) => t("Target"),
  "Sequential": (t) => t("Sequential"),
  "Random": (t) => t("Random"),
  "Read": (t) => t("Read"),
  "Write": (t) => t("Write"),
  "None (pointer chase)": (t) => t("None (pointer chase)"),
  "Random read": (t) => t("Random read"),
  "Random write": (t) => t("Random write"),
  "Sequential read": (t) => t("Sequential read"),
  "Sequential write": (t) => t("Sequential write"),
  "Random read/write": (t) => t("Random read/write"),
  "psync (safe)": (t) => t("psync (safe)"),
  "libaio (if supported)": (t) => t("libaio (if supported)"),
  "Upload (device → server)": (t) => t("Upload (device → server)"),
  "Download (server → device)": (t) => t("Download (server → device)"),
  "Bidirectional": (t) => t("Bidirectional"),
  "NPU": (t) => t("NPU"),
  "CDSP": (t) => t("CDSP"),
  "ADSP": (t) => t("ADSP"),
  "SDSP": (t) => t("SDSP"),
  "0 detects the online CPU count from /proc/cpuinfo.": (t) => t("0 detects the online CPU count from /proc/cpuinfo."),
  "Higher values make each CPU event heavier.": (t) => t("Higher values make each CPU event heavier."),
  "Examples: 64K, 1M, 16M.": (t) => t("Examples: 64K, 1M, 16M."),
  "Keep this below free RAM; 256M–1G is usually safe.": (t) => t("Keep this below free RAM; 256M–1G is usually safe."),
  "Use a path on the storage you want to test, e.g. /data/local/tmp/... or /sdcard/...": (t) => t("Use a path on the storage you want to test, e.g. /data/local/tmp/... or /sdcard/..."),
  "Examples: 4k, 64k, 1M.": (t) => t("Examples: 4k, 64k, 1M."),
  "Public server; change it if unreachable or use your own iperf3 -s host.": (t) => t("Public server; change it if unreachable or use your own iperf3 -s host."),
};

export function benchText(key: string, t: Translate): string {
  return BENCH_TEXT[key]?.(t) ?? key;
}
