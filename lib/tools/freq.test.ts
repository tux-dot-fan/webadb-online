// The frequency lab's parsing and rules.
//
// The unit is the thing most likely to be got wrong: a CPU reports
// kHz and a GPU reports Hz, and a tool that treats them as the same
// number is off by a factor of a thousand. So the unit is pinned
// here, along with the write ordering that decides whether a lock
// succeeds or fails with EINVAL.
//
// The platforms matter just as much. A modern phone puts its CPU
// frequencies in policy directories, an Adreno keeps its current
// frequency in one place and its limits in another, and a Mali driver
// has a third set of names. Each of those is a case here.
//
// Run: npx tsx lib/tools/freq.test.ts

import {
  buildCsv,
  buildJson,
  buildNodes,
  chartScale,
  classifyNode,
  dedupeKey,
  findClusters,
  formatHz,
  formatNodeValue,
  limitWriteOrder,
  parseAvailableFrequencies,
  parseDiscover,
  parseSample,
  toHz,
} from "./freq";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

/** A policy-style node, as a modern kernel reports it. */
const POLICY_LINES = [
  "N cpu0 cpufreq /sys/devices/system/cpu/cpufreq/policy0 scaling_cur_freq|scaling_min_freq|scaling_max_freq|scaling_available_frequencies|scaling_governor|cpuinfo_min_freq|cpuinfo_max_freq kHz",
  "C cpu0 1400000",
  "L cpu0 300000",
  "H cpu0 1800000",
  "I cpu0 300000",
  "X cpu0 1800000",
  "G cpu0 schedutil",
  "A cpu0 300000 900000 1400000 1800000",
  "P cpu0 0-3",
  "N cpu1 cpufreq /sys/devices/system/cpu/cpufreq/policy4 scaling_cur_freq|scaling_min_freq|scaling_max_freq|scaling_available_frequencies|scaling_governor|cpuinfo_min_freq|cpuinfo_max_freq kHz",
  "C cpu1 2400000",
  "L cpu1 400000",
  "H cpu1 3000000",
  "I cpu1 400000",
  "X cpu1 3000000",
  "G cpu1 performance",
  "A cpu1 400000 2400000 3000000",
  "P cpu1 4-7",
];

console.log("a modern kernel: one directory per policy");

{
  const nodes = buildNodes(parseDiscover(POLICY_LINES.join("\n")));
  ok(nodes.length === 2, "the two policies are two nodes", String(nodes.length));

  const little = nodes.find((n) => n.id === "cpu0")!;
  ok(little.kind === "cpu", "a policy is a cpu");
  ok(little.unit === "kHz", "a policy is in kHz", little.unit);
  ok(little.cores === "0-3", "the cores it covers are kept", little.cores);
  ok(little.label === "CPU 0-3", "it is labelled by its cores", little.label);
  ok(little.current === 1400000, "the current frequency is read");
  ok(little.hardwareMax === 1800000, "the hardware maximum is read");
  ok(little.governor === "schedutil", "the governor is read");
  ok(little.available?.length === 4, "the frequencies are read");

  ok(
    little.currentPath ===
      "/sys/devices/system/cpu/cpufreq/policy0/scaling_cur_freq",
    "the current file is absolute",
    little.currentPath,
  );
  ok(
    little.minPath === "/sys/devices/system/cpu/cpufreq/policy0/scaling_min_freq",
    "the limit files are absolute",
    little.minPath,
  );
  ok(
    little.maxPath === "/sys/devices/system/cpu/cpufreq/policy0/scaling_max_freq",
    "the upper limit file is absolute",
  );

  const big = nodes.find((n) => n.id === "cpu1")!;
  ok(big.cores === "4-7", "the second policy has its own cores");
  ok(big.label === "CPU 4-7", "the second policy is labelled by its cores");
}

console.log("an old kernel: one directory per core");

{
  const nodes = buildNodes(
    parseDiscover(
      [
        "N cpu0 cpufreq /sys/devices/system/cpu/cpu0/cpufreq scaling_cur_freq|scaling_min_freq|scaling_max_freq|scaling_available_frequencies|scaling_governor|cpuinfo_min_freq|cpuinfo_max_freq kHz",
        "C cpu0 1400000",
        "X cpu0 1800000",
        "N cpu1 cpufreq /sys/devices/system/cpu/cpu1/cpufreq scaling_cur_freq|scaling_min_freq|scaling_max_freq|scaling_available_frequencies|scaling_governor|cpuinfo_min_freq|cpuinfo_max_freq kHz",
        "C cpu1 1200000",
        "X cpu1 1800000",
      ].join("\n"),
    ),
  );
  ok(nodes.length === 2, "the two cores are two nodes");
  ok(nodes[0].cores === undefined, "a legacy core has no core list");
  ok(nodes[0].label === "CPU 0", "a legacy core is labelled by its number");
  ok(
    nodes[0].currentPath === "/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq",
    "the path is the core's own",
  );
}

console.log("Qualcomm: the frequency and the limits are in different places");

{
  const nodes = buildNodes(
    parseDiscover(
      [
        "N kgsl kgsl /sys/class/kgsl/kgsl-3d0 gpuclk|devfreq/min_freq|devfreq/max_freq|gpu_available_frequencies|devfreq/governor|| Hz",
        "C kgsl 612000000",
        "L kgsl 307200000",
        "H kgsl 612000000",
        "A kgsl 307200000 408000000 612000000",
        "G kgsl msm-adreno-tz",
      ].join("\n"),
    ),
  );
  const gpu = nodes[0];
  ok(gpu.kind === "gpu", "the adreno is a gpu", gpu.kind);
  ok(gpu.source === "kgsl", "the source is recorded", gpu.source);
  ok(gpu.label === "GPU", "it is labelled GPU", gpu.label);
  ok(gpu.unit === "Hz", "it is in hertz");
  ok(
    gpu.currentPath === "/sys/class/kgsl/kgsl-3d0/gpuclk",
    "the current frequency comes from gpuclk",
    gpu.currentPath,
  );
  ok(
    gpu.minPath === "/sys/class/kgsl/kgsl-3d0/devfreq/min_freq",
    "the lower limit comes from the devfreq directory",
    gpu.minPath,
  );
  ok(
    gpu.maxPath === "/sys/class/kgsl/kgsl-3d0/devfreq/max_freq",
    "the upper limit comes from the devfreq directory",
  );
  ok(
    gpu.availablePath === "/sys/class/kgsl/kgsl-3d0/gpu_available_frequencies",
    "the frequencies come from the top of the directory",
  );
  ok(gpu.governor === "msm-adreno-tz", "the governor is read");
}

console.log("the same GPU seen twice");

{
  const nodes = buildNodes(
    parseDiscover(
      [
        "N kgsl kgsl /sys/class/kgsl/kgsl-3d0 gpuclk|devfreq/min_freq|devfreq/max_freq|gpu_available_frequencies|devfreq/governor|| Hz",
        "C kgsl 612000000",
        "L kgsl 307200000",
        "H kgsl 612000000",
        "N df_kgsl-3d0 devfreq /sys/class/devfreq/kgsl-3d0 cur_freq|min_freq|max_freq|available_frequencies|governor|| Hz",
        "C df_kgsl-3d0 612000000",
        "L df_kgsl-3d0 307200000",
        "H df_kgsl-3d0 612000000",
        "A df_kgsl-3d0 307200000 612000000",
      ].join("\n"),
    ),
  );
  ok(nodes.length === 1, "the GPU is shown once", String(nodes.length));
  ok(nodes[0].source === "kgsl", "the richer node wins", nodes[0].source);
}

console.log("MediaTek Mali and the memory controller");

{
  const nodes = buildNodes(
    parseDiscover(
      [
        "N mali_13000000.mali mali /sys/class/misc/mali0/device/devfreq/13000000.mali cur_freq|min_freq|max_freq|available_frequencies|governor|| Hz",
        "C mali_13000000.mali 900000000",
        "L mali_13000000.mali 300000000",
        "H mali_13000000.mali 900000000",
        "N df_dmc devfreq /sys/class/devfreq/dmc cur_freq|min_freq|max_freq|available_frequencies|governor|| Hz",
        "C df_dmc 1866000000",
        "L df_dmc 800000000",
        "N df_npu devfreq /sys/class/devfreq/npu cur_freq|min_freq|max_freq|available_frequencies|governor|| Hz",
        "C df_npu 500000000",
        "N df_cpu-ddr devfreq /sys/class/devfreq/cpu-ddr cur_freq|min_freq|max_freq|available_frequencies|governor|| Hz",
        "C df_cpu-ddr 1200000000",
      ].join("\n"),
    ),
  );
  const mali = nodes.find((n) => n.source === "mali")!;
  ok(mali.kind === "gpu", "a mali node is a gpu", mali.kind);
  ok(mali.label === "GPU", "it is labelled GPU");
  ok(
    mali.currentPath ===
      "/sys/class/misc/mali0/device/devfreq/13000000.mali/cur_freq",
    "the path is the mali device's own",
  );

  const dmc = nodes.find((n) => n.id === "df_dmc")!;
  ok(dmc.kind === "dram", "dmc is dram", dmc.kind);
  const npu = nodes.find((n) => n.id === "df_npu")!;
  ok(npu.kind === "npu", "npu is npu", npu.kind);
  const ddr = nodes.find((n) => n.id === "df_cpu-ddr")!;
  ok(ddr.kind === "dram", "cpu-ddr is dram", ddr.kind);
}

console.log("a Mali driver that uses /sys/kernel/gpu");

{
  const nodes = buildNodes(
    parseDiscover(
      [
        "N kerngpu kerngpu /sys/kernel/gpu gpu_freq|gpu_min_freq|gpu_max_freq|gpu_available_frequencies||| Hz",
        "C kerngpu 850000000",
        "L kerngpu 300000000",
        "H kerngpu 850000000",
        "A kerngpu 300000000 850000000",
      ].join("\n"),
    ),
  );
  const gpu = nodes[0];
  ok(gpu.kind === "gpu", "it is a gpu");
  ok(
    gpu.currentPath === "/sys/kernel/gpu/gpu_freq",
    "the current frequency is gpu_freq",
    gpu.currentPath,
  );
  ok(gpu.minPath === "/sys/kernel/gpu/gpu_min_freq", "the limit is gpu_min_freq");
}

console.log("a part with no limits cannot be locked");

{
  const nodes = buildNodes(
    parseDiscover(
      "N df_ai devfreq /sys/class/devfreq/ai cur_freq||||governor|| Hz",
    ),
  );
  ok(nodes.length === 1, "the node is still found");
  ok(nodes[0].minPath === undefined, "it has no lower limit file");
  ok(nodes[0].maxPath === undefined, "it has no upper limit file");
  ok(nodes[0].currentPath !== undefined, "it still has a current frequency");
}

console.log("the units");

{
  ok(toHz(1400000, "kHz") === 1400000000, "kHz becomes Hz");
  ok(toHz(612000000, "Hz") === 612000000, "Hz stays Hz");
  ok(formatHz(1400000000) === "1.40 GHz", "a gigahertz", formatHz(1400000000));
  ok(formatHz(612000000) === "612 MHz", "a megahertz", formatHz(612000000));
  ok(formatHz(0) === "—", "nothing is a dash");
  ok(formatNodeValue(undefined, "Hz") === "—", "a missing value is a dash");
  ok(
    formatNodeValue(1400000, "kHz") === "1.40 GHz",
    "a kHz value is shown in hertz",
  );
}

console.log("sampling");

{
  const sample = parseSample(
    ["cpu0 1400000", "cpu4 2400000", "kgsl 612000000", "df_dmc ", "nonsense"].join(
      "\n",
    ),
  );
  ok(sample.cpu0 === 1400000, "a policy sample is read");
  ok(sample.kgsl === 612000000, "an adreno sample is read");
  ok(sample.nonsense === undefined, "a line with no number is skipped");
}

console.log("classifying the nodes");

{
  ok(classifyNode("cpu0", "/sys/devices/system/cpu/cpufreq/policy0", "cpufreq") === "cpu", "a policy");
  ok(classifyNode("dfgpu", "/sys/class/devfreq/gpu", "devfreq") === "gpu", "a gpu");
  ok(classifyNode("dfmali0", "/sys/class/devfreq/mali0", "devfreq") === "gpu", "mali is a gpu");
  ok(classifyNode("dfkgsl-3d0", "/sys/class/devfreq/kgsl-3d0", "devfreq") === "gpu", "kgsl is a gpu");
  ok(classifyNode("dfdmc", "/sys/class/devfreq/dmc", "devfreq") === "dram", "dmc is dram");
  ok(classifyNode("dfddr", "/sys/class/devfreq/ddr", "devfreq") === "dram", "ddr is dram");
  ok(classifyNode("dfnpu", "/sys/class/devfreq/npu", "devfreq") === "npu", "npu is npu");
  ok(classifyNode("dfcpu-l3", "/sys/class/devfreq/cpu-l3", "devfreq") === "dram", "l3 is dram");
  ok(classifyNode("dfsomething", "/sys/class/devfreq/something", "devfreq") === "other", "the rest is other");
}

console.log("the clusters");

{
  const nodes = buildNodes(parseDiscover(POLICY_LINES.join("\n")));
  const clusters = findClusters(nodes);
  ok(clusters.length === 2, "the policies are two clusters", String(clusters.length));
  ok(clusters[0]?.cores === "0-3", "the first cluster names its cores");
  ok(clusters[1]?.max === 3000000, "the cluster keeps its maximum");
}

console.log("the write order");

{
  ok(
    limitWriteOrder(2000000, 300000, 1800000).first === "max",
    "raising the limit writes the maximum first",
  );
  ok(
    limitWriteOrder(500000, 300000, 1800000).first === "min",
    "lowering the limit writes the minimum first",
  );
  ok(
    limitWriteOrder(1000000, 300000, 1800000).first === "min",
    "a limit inside the range writes the minimum first",
  );
  ok(
    limitWriteOrder(2000000, 300000, 1800000).second === "min",
    "the other file follows",
  );
}

console.log("the chart scale");

{
  const flat = chartScale([2400000000, 2400000000, 2400000000]);
  ok(flat.low < 2400000000, "a flat line still has room below it");
  ok(flat.high > 2400000000, "a flat line still has room above it");
  ok(
    (flat.high - flat.low) / 2400000000 < 0.3,
    "the scale does not zoom in so far that the curve looks like noise",
  );
  ok(chartScale([]).high > 0, "no values still give an axis");
  ok(chartScale([0, -1]).low === 0, "nonsense values do not go below zero");
}

console.log("the export");

{
  const nodes = buildNodes(parseDiscover(POLICY_LINES.join("\n")));
  const samples = [
    { time: 1700000000000, values: { cpu0: 1400000, kgsl: 612000000 } },
    { time: 1700000001000, values: { cpu0: 1000000, kgsl: 300000000 } },
  ];
  const csv = buildCsv(samples, nodes);
  const lines = csv.split("\n");
  ok(lines[0] === "time,cpu0,cpu1", "the header names the columns", lines[0]);
  ok(
    lines[1].startsWith("2023-11-14T") &&
      lines[1].endsWith("1400000000,"),
    "the values are in hertz",
    lines[1],
  );
  ok(
    lines[1].split(",").length === 3,
    "a node with no reading gets an empty cell, not a missing column",
    lines[1],
  );

  const json = JSON.parse(buildJson(samples, nodes));
  ok(json.format === "webadb-frequency-export", "the json is tagged");
  ok(json.unit === "Hz", "the json says the unit");
  ok(json.nodes.length === 2, "the json names the nodes");
  ok(json.nodes[0].source === "cpufreq", "the json records the driver");
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
