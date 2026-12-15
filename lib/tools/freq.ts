/**
 * The frequency lab: what the phone's CPU, GPU, DRAM and NPU are
 * doing right now, and how to pin them to a frequency.
 *
 * The platforms
 * -------------
 * There is no single place on Android where a frequency lives, and
 * the layouts differ by kernel generation and by vendor:
 *
 * - **CPU.** A modern kernel (Android 11 and up, and most current
 *   phones) puts one directory per *policy* in
 *   `/sys/devices/system/cpu/cpufreq/policyN/` — a policy is a
 *   cluster of cores that share a frequency, and the number is not
 *   the core number. An older kernel has one directory per *core* in
 *   `/sys/devices/system/cpu/cpuN/cpufreq/`. On a modern kernel
 *   those per-core paths are symlinks to the policy, so walking them
 *   finds the same cluster several times over.
 * - **GPU.** Qualcomm's Adreno keeps the current frequency in
 *   `gpuclk` at the top of `/sys/class/kgsl/kgsl-3d0/` but its
 *   limits in `devfreq/min_freq` — the two are in different places.
 *   Mali on a MediaTek or Exynos phone is a devfreq node called
 *   `13000000.mali`, reachable both through `/sys/class/devfreq/`
 *   and through `/sys/class/misc/mali0/device/devfreq/`. Some Mali
 *   kernels instead use `/sys/kernel/gpu/gpu_freq`, and some platform
 *   Mali drivers name their limits `hint_min_freq`.
 * - **DRAM and NPU.** Both are devfreq nodes, and the names differ
 *   by vendor: `dmc`, `cpu-ddr`, `cpu-l3`, `npu`, `ai`.
 *
 * So the tool **enumerates** what the phone has rather than assuming
 * a path, and each node carries the *files* it was found in. That is
 * what makes the lock work on a phone the author has never seen.
 *
 * The units
 * ---------
 * cpufreq reports kilohertz and devfreq reports hertz. Getting that
 * wrong is how a tool claims a phone is running at 2.4 kHz, so the
 * unit belongs to the node, not to a global.
 */

/** The unit a node's numbers are in. */
export type FreqUnit = "kHz" | "Hz";

/** What kind of part a node belongs to. */
export type FreqKind = "cpu" | "gpu" | "dram" | "npu" | "other";

/**
 * Where a node came from.
 *
 * The source decides the file names, which is why it is recorded
 * rather than guessed from the path.
 */
export type FreqSource =
  | "cpufreq"
  | "devfreq"
  | "kgsl"
  | "mali"
  | "kerngpu";

/** One frequency-controlled part. */
export interface FreqNode {
  /** The id used in the samples: "cpu0", "df_gpu". */
  id: string;
  /** The kind of part it is. */
  kind: FreqKind;
  /** Where it was found. */
  source: FreqSource;
  /** A name to show. */
  label: string;
  /** The unit the numbers are in. */
  unit: FreqUnit;
  /** The directory the files live in. */
  base: string;
  /** The file holding the live frequency. */
  currentPath?: string;
  /** The file holding the lower limit. */
  minPath?: string;
  /** The file holding the upper limit. */
  maxPath?: string;
  /** The file listing the supported frequencies. */
  availablePath?: string;
  /** The file holding the governor. */
  governorPath?: string;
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
  /** The scaling governor, when there is one. */
  governor?: string;
  /** The cores a policy covers, when it is a policy. */
  cores?: string;
}

/**
 * The command that finds every frequency-controlled part.
 *
 * One shell call, because one round trip over WebUSB is worth more
 * than a dozen. Each line is either a node descriptor or a value:
 *
 * ```
 * N <id> <source> <base> <files> <unit>
 * C <id> <value>        the current frequency
 * L <id> <value>        the lower limit
 * H <id> <value>        the upper limit
 * A <id> <value>        the supported frequencies
 * G <id> <value>        the governor
 * P <id> <value>        the cores a policy covers
 * ```
 *
 * A file name that is empty means the driver does not have it. The
 * file names are packed into one pipe-separated field, because a
 * field that is empty would otherwise vanish when the line is split
 * on whitespace and every name after it would shift along.
 *
 * The paths are absolute, and the browser writes them back verbatim,
 * so the browser never has to know where a phone keeps its GPU.
 */
export const DISCOVER_COMMAND = `emit() {
  id=$1; src=$2; b=$3; unit=$4
  shift 4
  echo "N $id $src $b $1|$2|$3|$4|$5|$6|$7 $unit"
  [ -n "$1" ] && echo "C $id $(cat $b/$1 2>/dev/null)"
  [ -n "$2" ] && echo "L $id $(cat $b/$2 2>/dev/null)"
  [ -n "$3" ] && echo "H $id $(cat $b/$3 2>/dev/null)"
  [ -n "$4" ] && echo "A $id $(cat $b/$4 2>/dev/null)"
  [ -n "$5" ] && echo "G $id $(cat $b/$5 2>/dev/null)"
  [ -n "$6" ] && echo "I $id $(cat $b/$6 2>/dev/null)"
  [ -n "$7" ] && echo "X $id $(cat $b/$7 2>/dev/null)"
}
if [ -d /sys/devices/system/cpu/cpufreq ]; then
  found=0
  for d in /sys/devices/system/cpu/cpufreq/policy*; do
    [ -d "$d" ] || continue
    found=1
    id="cpu\${d##*policy}"
    emit "$id" cpufreq "$d" kHz scaling_cur_freq scaling_min_freq scaling_max_freq scaling_available_frequencies scaling_governor cpuinfo_min_freq cpuinfo_max_freq
    echo "P $id $(cat $d/affected_cpus 2>/dev/null)"
  done
  if [ $found -eq 0 ]; then
    for d in /sys/devices/system/cpu/cpu[0-9]*/cpufreq; do
      [ -d "$d" ] || continue
      id="cpu\${d##*cpu}"; id="cpu\${id%/cpufreq}"
      emit "$id" cpufreq "$d" kHz scaling_cur_freq scaling_min_freq scaling_max_freq scaling_available_frequencies scaling_governor cpuinfo_min_freq cpuinfo_max_freq
    done
  fi
fi
for d in /sys/class/kgsl/kgsl-3d0; do
  [ -d "$d" ] || continue
  cur=""
  [ -e "$d/gpuclk" ] && cur="gpuclk"
  [ -z "$cur" ] && [ -e "$d/devfreq/cur_freq" ] && cur="devfreq/cur_freq"
  avail=""
  [ -e "$d/gpu_available_frequencies" ] && avail="gpu_available_frequencies"
  [ -z "$avail" ] && [ -e "$d/devfreq/available_frequencies" ] && avail="devfreq/available_frequencies"
  emit kgsl kgsl "$d" Hz "$cur" "devfreq/min_freq" "devfreq/max_freq" "$avail" "devfreq/governor" "" ""
done
for d in /sys/class/misc/mali0/device/devfreq/*; do
  [ -d "$d" ] || continue
  n=\${d##*/}
  emit "mali_$n" mali "$d" Hz cur_freq min_freq max_freq available_frequencies governor "" ""
done
for d in /sys/class/devfreq/*; do
  [ -d "$d" ] || continue
  n=\${d#/sys/class/devfreq/}
  cur="cur_freq"
  [ -e "$d/gpuclk" ] && cur="gpuclk"
  emit "df_$n" devfreq "$d" Hz "$cur" min_freq max_freq available_frequencies governor "" ""
done
for d in /sys/kernel/gpu; do
  [ -d "$d" ] || continue
  cur=""
  avail=""
  lo=""
  hi=""
  for f in gpu_freq mali_freq; do
    [ -z "$cur" ] && [ -e "$d/$f" ] && cur="$f"
  done
  for f in gpu_available_frequencies mali_available_frequencies; do
    [ -z "$avail" ] && [ -e "$d/$f" ] && avail="$f"
  done
  for f in gpu_min_freq mali_min_freq hint_min_freq; do
    [ -z "$lo" ] && [ -e "$d/$f" ] && lo="$f"
  done
  for f in gpu_max_freq mali_max_freq hint_max_freq; do
    [ -z "$hi" ] && [ -e "$d/$f" ] && hi="$f"
  done
  [ -z "$cur" ] && continue
  emit kerngpu kerngpu "$d" Hz "$cur" "$lo" "$hi" "$avail" "" "" ""
done`;

/**
 * The command that samples every node in one go.
 *
 * One shell call per sample rather than one per node: a phone with
 * three clusters and four devfreq nodes would otherwise cost seven
 * round trips a second.
 *
 * The shell parameter expansions are used instead of `basename` and
 * `sed` because they are POSIX and always present, where the tools
 * may not be.
 */
export const SAMPLE_COMMAND = `for d in /sys/devices/system/cpu/cpufreq/policy*; do
  [ -e "$d/scaling_cur_freq" ] || continue
  n=\${d##*policy}
  echo "cpu$n $(cat $d/scaling_cur_freq 2>/dev/null)"
done
if [ ! -d /sys/devices/system/cpu/cpufreq ] || [ -z "$(ls /sys/devices/system/cpu/cpufreq/policy* 2>/dev/null)" ]; then
  for d in /sys/devices/system/cpu/cpu[0-9]*/cpufreq; do
    [ -e "$d/scaling_cur_freq" ] || continue
    n=\${d##*cpu}; n=\${n%/cpufreq}
    echo "cpu$n $(cat $d/scaling_cur_freq 2>/dev/null)"
  done
fi
for d in /sys/class/kgsl/kgsl-3d0; do
  [ -e "$d/gpuclk" ] || continue
  echo "kgsl $(cat $d/gpuclk 2>/dev/null)"
done
for d in /sys/class/devfreq/*; do
  [ -e "$d/cur_freq" ] || continue
  n=\${d#/sys/class/devfreq/}
  echo "df_$n $(cat $d/cur_freq 2>/dev/null)"
done
for d in /sys/kernel/gpu; do
  [ -e "$d/gpu_freq" ] || continue
  echo "kerngpu $(cat $d/gpu_freq 2>/dev/null)"
done`;

/** A fact read from the discovery command. */
export type DiscoverFact = {
  /** The kind of fact: N is the descriptor, C the current. */
  key: string;
  /** The node it belongs to. */
  id: string;
  /** The value. */
  value: string;
};

/**
 * Parse the discovery output into facts.
 *
 * The descriptor line has a fixed number of fields, so it is split
 * on whitespace. The value lines keep everything after the second
 * space, because a list of frequencies is full of spaces.
 */
export function parseDiscover(output: string): DiscoverFact[] {
  const facts: DiscoverFact[] = [];
  for (const line of output.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) continue;
    const [key, id, ...rest] = parts;
    if (key === "N") {
      facts.push({ key, id, value: rest.join(" ") });
      continue;
    }
    if (parts.length < 3) continue;
    facts.push({ key, id, value: rest.join(" ") });
  }
  return facts;
}

/**
 * The node descriptor, as it comes off the wire.
 */
interface NodeDescriptor {
  id: string;
  source: FreqSource;
  base: string;
  currentFile?: string;
  minFile?: string;
  maxFile?: string;
  availableFile?: string;
  governorFile?: string;
  unit: FreqUnit;
  hardwareMinFile?: string;
  hardwareMaxFile?: string;
}

/** Parse the descriptor line. */
function parseDescriptor(id: string, value: string): NodeDescriptor | null {
  const parts = value.split(/\s+/);
  if (parts.length < 4) return null;
  const [source, base, files, unit] = parts;
  if (!base || !files) return null;
  const [
    currentFile,
    minFile,
    maxFile,
    availableFile,
    governorFile,
    hardwareMinFile,
    hardwareMaxFile,
  ] = files.split("|");
  return {
    id,
    source: source as FreqSource,
    base,
    currentFile: currentFile || undefined,
    minFile: minFile || undefined,
    maxFile: maxFile || undefined,
    availableFile: availableFile || undefined,
    governorFile: governorFile || undefined,
    unit: unit === "kHz" ? "kHz" : "Hz",
    hardwareMinFile: hardwareMinFile || undefined,
    hardwareMaxFile: hardwareMaxFile || undefined,
  };
}

/**
 * Build the node list from the discovery facts.
 *
 * A node with no readable current frequency is still a node: the
 * driver may expose the limits but not the live value, and showing
 * the limits is more useful than hiding the part entirely.
 */
export function buildNodes(facts: DiscoverFact[]): FreqNode[] {
  const descriptors = new Map<string, NodeDescriptor>();
  const values = new Map<string, Map<string, string>>();
  const order: string[] = [];

  for (const fact of facts) {
    if (fact.key === "N") {
      const descriptor = parseDescriptor(fact.id, fact.value);
      if (!descriptor) continue;
      if (!descriptors.has(fact.id)) order.push(fact.id);
      descriptors.set(fact.id, descriptor);
      continue;
    }
    if (!descriptors.has(fact.id) && !values.has(fact.id)) {
      // A value with no descriptor: the phone has a node the shell
      // could not describe. Keep it rather than losing the reading.
      values.set(fact.id, new Map());
      order.push(fact.id);
    }
    const map = values.get(fact.id) ?? new Map<string, string>();
    map.set(fact.key, fact.value);
    values.set(fact.id, map);
  }

  const number = (value: string | undefined): number | undefined => {
    if (value === undefined) return undefined;
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
  };

  const nodes: FreqNode[] = [];
  for (const id of order) {
    const descriptor = descriptors.get(id);
    const map = values.get(id) ?? new Map<string, string>();
    if (!descriptor) continue;

    const node: FreqNode = {
      id,
      kind: "other",
      source: descriptor.source,
      label: id,
      unit: descriptor.unit,
      base: descriptor.base,
      currentPath: descriptor.currentFile
        ? `${descriptor.base}/${descriptor.currentFile}`
        : undefined,
      minPath: descriptor.minFile
        ? `${descriptor.base}/${descriptor.minFile}`
        : undefined,
      maxPath: descriptor.maxFile
        ? `${descriptor.base}/${descriptor.maxFile}`
        : undefined,
      availablePath: descriptor.availableFile
        ? `${descriptor.base}/${descriptor.availableFile}`
        : undefined,
      governorPath: descriptor.governorFile
        ? `${descriptor.base}/${descriptor.governorFile}`
        : undefined,
      current: number(map.get("C")),
      min: number(map.get("L")),
      max: number(map.get("H")),
      hardwareMin: number(map.get("I")),
      hardwareMax: number(map.get("X")),
      governor: map.get("G")?.trim() || undefined,
      cores: map.get("P")?.trim() || undefined,
    };
    const available = parseAvailableFrequencies(map.get("A") ?? "");
    if (available.length > 0) node.available = available;

    node.kind = classifyNode(id, descriptor.base, descriptor.source);
    node.label = labelFor(node);
    nodes.push(node);
  }

  return dedupeNodes(nodes);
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
  return Array.from(new Set(values)).sort((a, b) => a - b);
}

/**
 * What kind of part a node is.
 *
 * The names come from the driver, so this is pattern matching, and a
 * pattern that does not match leaves the node as "other" rather than
 * guessing. A node labelled "other" is still shown and still
 * lockable — it is just not filed under a heading.
 */
export function classifyNode(
  id: string,
  path: string,
  source?: FreqSource,
): FreqKind {
  const name = `${id} ${path}`.toLowerCase();
  if (source === "cpufreq" || id.startsWith("cpu")) return "cpu";
  if (source === "kgsl") return "gpu";
  if (/npu|neural|ipu|aipu|\bai\b/.test(name)) return "npu";
  if (/gpu|gfx|mali|adreno|kgsl|img/.test(name)) return "gpu";
  if (/dram|ddr|dmc|mem|lat|l3|llc/.test(name)) return "dram";
  return "other";
}

/** A name to show for a node. */
export function labelFor(node: FreqNode): string {
  if (node.kind === "cpu") {
    const cores = node.cores;
    const index = node.id.replace("cpu", "");
    return cores ? `CPU ${cores}` : `CPU ${index}`;
  }
  if (node.source === "kgsl" || node.source === "mali" || node.source === "kerngpu") {
    return "GPU";
  }
  const name = node.base.split("/").pop() ?? node.id;
  const pretty = name
    .replace(/[-_]?(gpu|gfx|devfreq|dmc|mali[0-9]*)$/i, "")
    .replace(/[-_]/g, " ")
    .trim();
  return pretty || name;
}

/**
 * The key two nodes are the same device by.
 *
 * The same GPU is reachable through more than one path — an Adreno
 * is both `/sys/class/kgsl/kgsl-3d0` and a devfreq node — and the
 * tool would otherwise show it twice.
 */
export function dedupeKey(node: FreqNode): string {
  // The CPU is special: its nodes are all called "cpufreq" or
  // "policy0", so the directory name cannot tell them apart. The id
  // can.
  if (node.kind === "cpu") return `cpu:${node.id}`;

  const name = node.base.split("/").pop() ?? node.id;
  const device = name
    .replace(/[-_]?(gpu|gfx|devfreq|dmc|mali[0-9]*|3d0)$/i, "")
    .replace(/[0-9a-f]{4,}\.?/gi, "")
    .replace(/[-_]/g, "")
    .toLowerCase();
  return `${node.kind}:${device || node.id.toLowerCase()}`;
}

/**
 * Merge two views of the same device.
 *
 * The same GPU is often reachable through two paths, and each path
 * knows something the other does not: the Adreno's top directory
 * has the live frequency in `gpuclk`, while its devfreq directory
 * has the list of supported frequencies. Picking one would throw
 * away half of what the phone is telling us, so each piece is taken
 * from whichever node actually has it.
 */
export function mergeNodes(a: FreqNode, b: FreqNode): FreqNode {
  const merged: FreqNode = { ...a };

  if (merged.current === undefined && b.current !== undefined) {
    merged.current = b.current;
    merged.currentPath = b.currentPath;
  }
  if (merged.min === undefined && b.min !== undefined) {
    merged.min = b.min;
    merged.minPath = b.minPath;
  }
  if (merged.max === undefined && b.max !== undefined) {
    merged.max = b.max;
    merged.maxPath = b.maxPath;
  }
  if (merged.hardwareMin === undefined && b.hardwareMin !== undefined) {
    merged.hardwareMin = b.hardwareMin;
  }
  if (merged.hardwareMax === undefined && b.hardwareMax !== undefined) {
    merged.hardwareMax = b.hardwareMax;
  }
  if (!merged.available?.length && b.available?.length) {
    merged.available = b.available;
    merged.availablePath = b.availablePath;
  }
  if (!merged.governor && b.governor) {
    merged.governor = b.governor;
    merged.governorPath = b.governorPath;
  }
  if (!merged.cores && b.cores) merged.cores = b.cores;

  // A merged node may now know a limit file the first node did not.
  if (!merged.minPath && b.minPath) merged.minPath = b.minPath;
  if (!merged.maxPath && b.maxPath) merged.maxPath = b.maxPath;
  if (!merged.currentPath && b.currentPath) merged.currentPath = b.currentPath;

  return merged;
}

/**
 * Drop the duplicates, merging each pair of them.
 *
 * The merged node is the one worth locking: it knows the live
 * frequency, the limits and the list of supported frequencies, even
 * when those come from different directories.
 */
export function dedupeNodes(nodes: FreqNode[]): FreqNode[] {
  const indexByKey = new Map<string, number>();
  const keep: FreqNode[] = [];

  for (const node of nodes) {
    const key = dedupeKey(node);
    const index = indexByKey.get(key);
    if (index === undefined) {
      indexByKey.set(key, keep.length);
      keep.push(node);
      continue;
    }
    keep[index] = mergeNodes(keep[index], node);
  }
  return keep;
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
  cores: string;
  /** The hardware maximum, in kHz. */
  max?: number;
  /** The hardware minimum, in kHz. */
  min?: number;
}

/** Group the CPU nodes into clusters. */
export function findClusters(nodes: FreqNode[]): CpuCluster[] {
  const cpus = nodes.filter((node) => node.kind === "cpu");
  const clusters = new Map<string, CpuCluster>();
  for (const node of cpus) {
    const key = `${node.hardwareMin ?? "?"}-${node.hardwareMax ?? "?"}`;
    let cluster = clusters.get(key);
    if (!cluster) {
      cluster = {
        cores: node.cores ?? node.id.replace("cpu", ""),
        max: node.hardwareMax,
        min: node.hardwareMin,
      };
      clusters.set(key, cluster);
    }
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
        source: node.source,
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
