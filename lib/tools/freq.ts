/**
 * The frequency lab: what the phone's CPU, GPU, DRAM and NPU are
 * doing right now, and how to pin them to a frequency.
 *
 * Where the numbers come from
 * ---------------------------
 * Every frequency in Android comes out of the kernel's cpufreq or
 * devfreq drivers, and both expose the same handful of files:
 *
 *   - **cpufreq** — one directory per core under
 *     `/sys/devices/system/cpu/cpuN/cpufreq/`. The current frequency
 *     is in `scaling_cur_freq`, in **kHz**. The hardware range is in
 *     `cpuinfo_min_freq` and `cpuinfo_max_freq`; the *current* limits
 *     are in `scaling_min_freq` and `scaling_max_freq`, and those are
 *     the two files that lock a core.
 *   - **devfreq** — one directory per device under
 *     `/sys/class/devfreq/`. The current frequency is in `cur_freq`,
 *     in **Hz**. The same two files, `min_freq` and `max_freq`, set
 *     the limits. Not every device has an `available_frequencies`
 *     file.
 *
 * The units differ between the two, and getting that wrong is how a
 * tool ends up claiming a phone is running at 2.4 kHz. So the unit
 * is part of the node, not a global.
 *
 * Why the paths are discovered rather than hard-coded
 * --------------------------------------------------
 * The GPU driver differs between manufacturers — Mali, Adreno,
 * PowerVR, Xclipse — and so does the NPU and the memory controller.
 * Rather than guess a path per vendor, this enumerates what the
 * device actually has: every cpufreq directory and every devfreq
 * directory. The tool then labels them by what they look like.
 */

/** The unit a node's numbers are in. */
export type FreqUnit = "kHz" | "Hz";

/** What kind of part a node belongs to. */
export type FreqKind = "cpu" | "gpu" | "dram" | "npu" | "other";

/** One frequency-controlled part. */
export interface FreqNode {
  /** The id used in the samples: "cpu0", "df_gpu". */
  id: string;
  /** The kind of part it is. */
  kind: FreqKind;
  /** A name to show. */
  label: string;
  /** The unit the numbers are in. */
  unit: FreqUnit;
  /** The sysfs directory. */
  path: string;
  /** The current frequency. */
  current?: number;
  /** The current lower limit. */
  min?: number;
  /** The current upper limit. */
  max?: number;
  /** The hardware's own range, when the driver reports it. */
  hardwareMin?: number;
  /** The hardware's own maximum, when the driver reports it. */
  hardwareMax?: number;
  /** The frequencies the driver says it can run at. */
  available?: number[];
  /** The scaling governor, for the CPU nodes. */
  governor?: string;
}

/** The directory of the cpufreq nodes. */
export const CPUFREQ_GLOB = "/sys/devices/system/cpu/cpu*/cpufreq";

/** The directory of the devfreq nodes. */
export const DEVFEQ_DIR = "/sys/class/devfreq";

/**
 * The command that samples every node in one go.
 *
 * One shell call per sample rather than one per node: a phone with
 * eight cores and four devfreq nodes would otherwise cost twelve
 * round trips a second, and each round trip is milliseconds over
 * WebUSB.
 *
 * The shell parameter expansions (`${d#prefix}`) are used instead of
 * `basename` and `sed` because they are POSIX and always present,
 * where the tools may not be.
 */
export const SAMPLE_COMMAND = [
  'for d in /sys/devices/system/cpu/cpu*/cpufreq; do',
  '  [ -e "$d/scaling_cur_freq" ] || continue',
  '  n=${d#/sys/devices/system/cpu/cpu}; n=${n%/cpufreq}',
  '  echo "cpu$n $(cat $d/scaling_cur_freq 2>/dev/null)"',
  'done',
  'for d in /sys/class/devfreq/*; do',
  '  [ -e "$d/cur_freq" ] || continue',
  '  n=${d#/sys/class/devfreq/}',
  '  echo "df$n $(cat $d/cur_freq 2>/dev/null)"',
  'done',
].join("; ");

/**
 * The command that reads everything about the nodes.
 *
 * The output is one `key value` line per fact, so the parser does
 * not have to know which file each value came from.
 */
export const DISCOVER_COMMAND = [
  'for d in /sys/devices/system/cpu/cpu*/cpufreq; do',
  '  [ -d "$d" ] || continue',
  '  n=${d#/sys/devices/system/cpu/cpu}; n=${n%/cpufreq}',
  '  echo "N cpu$n $d"',
  '  echo "C cpu$n $(cat $d/scaling_cur_freq 2>/dev/null)"',
  '  echo "L cpu$n $(cat $d/scaling_min_freq 2>/dev/null)"',
  '  echo "H cpu$n $(cat $d/scaling_max_freq 2>/dev/null)"',
  '  echo "I cpu$n $(cat $d/cpuinfo_min_freq 2>/dev/null)"',
  '  echo "X cpu$n $(cat $d/cpuinfo_max_freq 2>/dev/null)"',
  '  echo "G cpu$n $(cat $d/scaling_governor 2>/dev/null)"',
  '  echo "A cpu$n $(cat $d/scaling_available_frequencies 2>/dev/null)"',
  'done',
  'for d in /sys/class/devfreq/*; do',
  '  [ -d "$d" ] || continue',
  '  n=${d#/sys/class/devfreq/}',
  '  echo "N df$n $d"',
  '  echo "C df$n $(cat $d/cur_freq 2>/dev/null)"',
  '  echo "L df$n $(cat $d/min_freq 2>/dev/null)"',
  '  echo "H df$n $(cat $d/max_freq 2>/dev/null)"',
  '  echo "A df$n $(cat $d/available_frequencies 2>/dev/null)"',
  '  echo "G df$n $(cat $d/governor 2>/dev/null)"',
  'done',
].join("; ");

/** A fact read from the discovery command. */
export type DiscoverFact = {
  /** The kind of fact: N is the path, C the current, L the min. */
  key: string;
  /** The node it belongs to. */
  id: string;
  /** The value. */
  value: string;
};

/**
 * Parse the discovery output into facts.
 *
 * The lines are `KEY id value`, and the value may contain spaces — a
 * path has none, but a governor's name might, and an available
 * frequencies list is full of them. So the value is everything after
 * the second space.
 */
export function parseDiscover(output: string): DiscoverFact[] {
  const facts: DiscoverFact[] = [];
  for (const line of output.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(" ");
    if (parts.length < 3) continue;
    const [key, id, ...rest] = parts;
    facts.push({ key, id, value: rest.join(" ") });
  }
  return facts;
}

/**
 * Build the node list from the discovery facts.
 *
 * A node with no readable current frequency is still a node: the
 * driver may expose the limits but not the live value, and showing
 * the limits is more useful than hiding the part entirely.
 */
export function buildNodes(facts: DiscoverFact[]): FreqNode[] {
  const byId = new Map<string, FreqNode>();
  const order: string[] = [];

  const ensure = (id: string): FreqNode => {
    let node = byId.get(id);
    if (!node) {
      const isCpu = id.startsWith("cpu");
      node = {
        id,
        kind: "other",
        label: id,
        unit: isCpu ? "kHz" : "Hz",
        path: "",
      };
      byId.set(id, node);
      order.push(id);
    }
    return node;
  };

  const number = (value: string): number | undefined => {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
  };

  for (const fact of facts) {
    const node = ensure(fact.id);
    switch (fact.key) {
      case "N":
        node.path = fact.value.trim();
        break;
      case "C":
        node.current = number(fact.value);
        break;
      case "L":
        node.min = number(fact.value);
        break;
      case "H":
        node.max = number(fact.value);
        break;
      case "I":
        node.hardwareMin = number(fact.value);
        break;
      case "X":
        node.hardwareMax = number(fact.value);
        break;
      case "G":
        node.governor = fact.value.trim() || undefined;
        break;
      case "A": {
        const available = parseAvailableFrequencies(fact.value);
        if (available.length > 0) node.available = available;
        break;
      }
      default:
        break;
    }
  }

  for (const id of order) {
    const node = byId.get(id)!;
    node.kind = classifyNode(id, node.path);
    node.label = labelFor(node);
  }

  return order.map((id) => byId.get(id)!);
}

/**
 * The frequencies a driver says it can run at.
 *
 * The file holds them space-separated, one per line or all on one
 * line depending on the driver. Both are accepted.
 */
export function parseAvailableFrequencies(text: string): number[] {
  const values: number[] = [];
  for (const part of text.trim().split(/\s+/)) {
    if (!part) continue;
    const parsed = Number(part);
    if (Number.isFinite(parsed) && parsed > 0) values.push(parsed);
  }
  // Sorted, and without duplicates: some drivers list them in order
  // and some do not.
  return Array.from(new Set(values)).sort((a, b) => a - b);
}

/**
 * What kind of part a node is.
 *
 * The names come from the driver, so this is a matter of pattern
 * matching, and a pattern that does not match leaves the node as
 * "other" rather than guessing. A node labelled "other" is still
 * shown and still lockable — it is just not filed under a heading.
 */
export function classifyNode(id: string, path: string): FreqKind {
  const name = `${id} ${path}`.toLowerCase();
  if (id.startsWith("cpu")) return "cpu";
  if (/npu|neural|ipu|aipu/.test(name)) return "npu";
  if (/gpu|gfx|mali|adreno|kgsl|img/.test(name)) return "gpu";
  if (/dram|ddr|dmc|mem|l3|llc|memlat/.test(name)) return "dram";
  return "other";
}

/** A name to show for a node. */
export function labelFor(node: FreqNode): string {
  if (node.kind === "cpu") return node.id.replace("cpu", "CPU ");
  const name = node.path.split("/").pop() ?? node.id;
  const pretty = name
    .replace(/[-_]?(gpu|gfx|devfreq|dmc)$/i, "")
    .replace(/[-_]/g, " ")
    .trim();
  return pretty || name;
}

/**
 * Parse a sample of the frequencies.
 *
 * The sample command prints `id value` per line, and a value that
 * could not be read is empty.
 */
export function parseSample(output: string): Record<string, number> {
  const sample: Record<string, number> = {};
  for (const line of output.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const space = trimmed.indexOf(" ");
    if (space < 0) continue;
    const id = trimmed.slice(0, space).trim();
    const value = Number(trimmed.slice(space + 1).trim());
    if (!id || !Number.isFinite(value)) continue;
    sample[id] = value;
  }
  return sample;
}

/** The value in hertz, whatever unit the node reports in. */
export function toHz(value: number, unit: FreqUnit): number {
  return unit === "kHz" ? value * 1000 : value;
}

/**
 * A frequency as a person reads it.
 *
 * Below a megahertz it is unusual and the raw number says more; from
 * there it is MHz, and from a gigahertz it is GHz.
 */
export function formatHz(hz: number): string {
  if (!Number.isFinite(hz) || hz <= 0) return "—";
  if (hz >= 1e9) return `${(hz / 1e9).toFixed(2)} GHz`;
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(0)} MHz`;
  if (hz >= 1e3) return `${(hz / 1e3).toFixed(0)} kHz`;
  return `${Math.round(hz)} Hz`;
}

/** The value in the node's own unit, formatted. */
export function formatNodeValue(value: number | undefined, unit: FreqUnit): string {
  if (value === undefined) return "—";
  return formatHz(toHz(value, unit));
}

/**
 * The cores, grouped into the clusters they form.
 *
 * A phone with a big.LITTLE or a three-tier design has cores that
 * share a maximum frequency, and those are the groups worth locking
 * together. The grouping is by the hardware maximum, which is the
 * one value the driver cannot change at runtime.
 */
export interface CpuCluster {
  /** The cores in the cluster. */
  cores: number[];
  /** The hardware maximum, in kHz. */
  max?: number;
  /** The hardware minimum, in kHz. */
  min?: number;
}

/** Group the CPU nodes into clusters. */
export function findClusters(nodes: FreqNode[]): CpuCluster[] {
  const cpus = nodes
    .filter((node) => node.kind === "cpu")
    .map((node) => ({
      core: Number(node.id.replace("cpu", "")),
      node,
    }))
    .filter((entry) => Number.isFinite(entry.core))
    .sort((a, b) => a.core - b.core);

  const clusters = new Map<string, CpuCluster>();
  for (const { core, node } of cpus) {
    const key = `${node.hardwareMin ?? "?"}-${node.hardwareMax ?? "?"}`;
    let cluster = clusters.get(key);
    if (!cluster) {
      cluster = { cores: [], max: node.hardwareMax, min: node.hardwareMin };
      clusters.set(key, cluster);
    }
    cluster.cores.push(core);
  }
  return Array.from(clusters.values());
}

/** One sample of every node, with a timestamp. */
export interface FrequencySample {
  /** When the sample was taken, milliseconds since the epoch. */
  time: number;
  /** The value of each node, in its own unit. */
  values: Record<string, number>;
}

/**
 * Build a CSV of the samples.
 *
 * One row per sample, one column per node, with the time first. The
 * values are in hertz so that a CPU in kHz and a GPU in Hz can sit in
 * the same file without the reader having to know which is which.
 */
export function buildCsv(
  samples: FrequencySample[],
  nodes: FreqNode[],
): string {
  const header = ["time", ...nodes.map((node) => node.id)];
  const rows = samples.map((sample) => {
    const cells = nodes.map((node) => {
      const value = sample.values[node.id];
      if (value === undefined) return "";
      return String(Math.round(toHz(value, node.unit)));
    });
    return [new Date(sample.time).toISOString(), ...cells].join(",");
  });
  return [header.join(","), ...rows].join("\n");
}

/** Build a JSON export of the samples. */
export function buildJson(
  samples: FrequencySample[],
  nodes: FreqNode[],
): string {
  return `${JSON.stringify(
    {
      format: "webadb-frequency-export",
      unit: "Hz",
      nodes: nodes.map((node) => ({
        id: node.id,
        kind: node.kind,
        label: node.label,
        unit: node.unit,
      })),
      samples,
    },
    null,
    2,
  )}\n`;
}

/**
 * The order to write the two limit files in.
 *
 * Writing a minimum above the current maximum fails, and so does
 * writing a maximum below the current minimum. So the order depends
 * on which way the target is moving: raising the limit writes the
 * maximum first, lowering it writes the minimum first.
 */
export function limitWriteOrder(
  target: number,
  currentMin: number | undefined,
  currentMax: number | undefined,
): { first: "min" | "max"; second: "min" | "max" } {
  if (currentMax !== undefined && target > currentMax) {
    return { first: "max", second: "min" };
  }
  return { first: "min", second: "max" };
}

/**
 * The vertical scale of a chart.
 *
 * The floor is not zero: when the frequencies sit in a narrow band —
 * a CPU holding a steady 2.4 GHz, say — a zero floor squashes the
 * curve into a flat line at the top. So the axis starts a little
 * below the lowest value instead.
 */
export interface ChartScale {
  /** The bottom of the axis, in hertz. */
  low: number;
  /** The top of the axis, in hertz. */
  high: number;
}

/** The vertical scale for a set of values, in hertz. */
export function chartScale(values: number[]): ChartScale {
  const finite = values.filter((v) => Number.isFinite(v) && v > 0);
  if (finite.length === 0) return { low: 0, high: 1 };
  const max = Math.max(...finite);
  const min = Math.min(...finite);
  const span = Math.max(max - min, max * 0.08, 1);
  return {
    low: Math.max(0, min - span * 0.15),
    high: max + span * 0.08,
  };
}
