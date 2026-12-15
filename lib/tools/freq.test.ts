// The frequency lab's parsing and rules.
//
// The unit is the thing most likely to be got wrong: a CPU reports
// kHz and a GPU reports Hz, and a tool that treats them as the same
// number is off by a factor of a thousand. So the unit is pinned
// here, along with the write ordering that decides whether a lock
// succeeds or fails with EINVAL.
//
// Run: npx tsx lib/tools/freq.test.ts

import {
  buildCsv,
  chartScale,
  buildJson,
  buildNodes,
  classifyNode,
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

console.log("reading the discovery output");

{
  const output = [
    "N cpu0 /sys/devices/system/cpu/cpu0/cpufreq",
    "C cpu0 1400000",
    "L cpu0 300000",
    "H cpu0 1400000",
    "I cpu0 300000",
    "X cpu0 1400000",
    "G cpu0 schedutil",
    "A cpu0 300000 600000 900000 1200000 1400000",
    "N cpu1 /sys/devices/system/cpu/cpu1/cpufreq",
    "C cpu1 1400000",
    "X cpu1 1400000",
    "N dfgpu /sys/class/devfreq/gpu",
    "C dfgpu 612000000",
    "L dfgpu 307200000",
    "H dfgpu 612000000",
    "A dfgpu 307200000 408000000 612000000",
    "N dfdmc /sys/class/devfreq/dmc",
    "C dfdmc 1866000000",
  ].join("\n");

  const facts = parseDiscover(output);
  ok(facts.length === 18, "every line is read", String(facts.length));
  ok(
    facts[7]?.value === "300000 600000 900000 1200000 1400000",
    "a value with spaces is kept whole",
    facts[7]?.value,
  );

  const nodes = buildNodes(facts);
  ok(nodes.length === 4, "the nodes are built", String(nodes.length));

  const cpu0 = nodes.find((n) => n.id === "cpu0")!;
  ok(cpu0.kind === "cpu", "a cpu node is a cpu");
  ok(cpu0.unit === "kHz", "a cpu node is in kHz", cpu0.unit);
  ok(cpu0.current === 1400000, "the current frequency is read");
  ok(cpu0.hardwareMax === 1400000, "the hardware maximum is read");
  ok(cpu0.governor === "schedutil", "the governor is read");
  ok(cpu0.available?.length === 5, "the available frequencies are read");

  const gpu = nodes.find((n) => n.id === "dfgpu")!;
  ok(gpu.kind === "gpu", "a gpu node is a gpu", gpu.kind);
  ok(gpu.unit === "Hz", "a devfreq node is in Hz", gpu.unit);
  ok(gpu.available?.[2] === 612000000, "the gpu frequencies are read");

  const dmc = nodes.find((n) => n.id === "dfdmc")!;
  ok(dmc.kind === "dram", "a memory node is dram", dmc.kind);
  ok(dmc.available === undefined, "a node with no list has no list");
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
    formatNodeValue(1400000, "kHz"),
  );
}

console.log("sampling");

{
  const sample = parseSample(
    ["cpu0 1400000", "cpu1 1000000", "dfgpu 612000000", "dfgpu ", "nonsense"].join(
      "\n",
    ),
  );
  ok(sample.cpu0 === 1400000, "a cpu sample is read");
  ok(sample.dfgpu === 612000000, "a gpu sample is read");
  ok(sample.nonsense === undefined, "a line with no number is skipped");
}

console.log("classifying the nodes");

{
  ok(classifyNode("cpu0", "/sys/devices/system/cpu/cpu0/cpufreq") === "cpu", "a cpu");
  ok(classifyNode("dfgpu", "/sys/class/devfreq/gpu") === "gpu", "a gpu");
  ok(classifyNode("dfmali0", "/sys/class/devfreq/mali0") === "gpu", "mali is a gpu");
  ok(classifyNode("dfkgsl-3d0", "/sys/class/devfreq/kgsl-3d0") === "gpu", "kgsl is a gpu");
  ok(classifyNode("dfdmc", "/sys/class/devfreq/dmc") === "dram", "dmc is dram");
  ok(classifyNode("dfddr", "/sys/class/devfreq/ddr") === "dram", "ddr is dram");
  ok(classifyNode("dfnpu", "/sys/class/devfreq/npu") === "npu", "npu is npu");
  ok(classifyNode("dfcpu-l3", "/sys/class/devfreq/cpu-l3") === "dram", "l3 is dram");
  ok(classifyNode("dfsomething", "/sys/class/devfreq/something") === "other", "the rest is other");
}

console.log("the available frequencies");

{
  ok(
    parseAvailableFrequencies("300000 600000 900000").length === 3,
    "a space-separated list is read",
  );
  ok(
    parseAvailableFrequencies("900000\n600000\n300000\n")[0] === 300000,
    "a list is sorted",
  );
  ok(
    parseAvailableFrequencies("600000 600000")[0] === 600000 &&
      parseAvailableFrequencies("600000 600000").length === 1,
    "a duplicate is dropped",
  );
  ok(parseAvailableFrequencies("").length === 0, "an empty file is no list");
}

console.log("the clusters");

{
  const nodes = buildNodes(
    parseDiscover(
      [
        "N cpu0 /sys/devices/system/cpu/cpu0/cpufreq",
        "I cpu0 300000",
        "X cpu0 1800000",
        "N cpu1 /sys/devices/system/cpu/cpu1/cpufreq",
        "I cpu1 300000",
        "X cpu1 1800000",
        "N cpu2 /sys/devices/system/cpu/cpu2/cpufreq",
        "I cpu2 400000",
        "X cpu2 2400000",
      ].join("\n"),
    ),
  );
  const clusters = findClusters(nodes);
  ok(clusters.length === 2, "the cores are in two clusters", String(clusters.length));
  ok(clusters[0]?.cores.join(",") === "0,1", "the first cluster holds two cores");
  ok(clusters[1]?.cores.join(",") === "2", "the second cluster holds one");
  ok(clusters[1]?.max === 2400000, "the cluster keeps its maximum");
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
    String((flat.high - flat.low) / 2400000000),
  );
  ok(chartScale([]).high > 0, "no values still give an axis");
  ok(chartScale([0, -1]).low === 0, "nonsense values do not go below zero");

  const wide = chartScale([300000000, 2400000000]);
  ok(wide.low < 300000000, "the lowest value is inside the axis");
  ok(wide.high > 2400000000, "the highest value is inside the axis");
}

console.log("the export");

{
  const nodes = buildNodes(
    parseDiscover(
      [
        "N cpu0 /sys/devices/system/cpu/cpu0/cpufreq",
        "N dfgpu /sys/class/devfreq/gpu",
      ].join("\n"),
    ),
  );
  const samples = [
    { time: 1700000000000, values: { cpu0: 1400000, dfgpu: 612000000 } },
    { time: 1700000001000, values: { cpu0: 1000000, dfgpu: 300000000 } },
  ];
  const csv = buildCsv(samples, nodes);
  const lines = csv.split("\n");
  ok(lines[0] === "time,cpu0,dfgpu", "the header names the columns", lines[0]);
  ok(
    lines[1].startsWith("2023-11-14T") &&
      lines[1].endsWith("1400000000,612000000"),
    "the values are in hertz",
    lines[1],
  );
  ok(lines.length === 3, "one row per sample", String(lines.length));

  const json = JSON.parse(buildJson(samples, nodes));
  ok(json.format === "webadb-frequency-export", "the json is tagged");
  ok(json.unit === "Hz", "the json says the unit");
  ok(json.nodes.length === 2, "the json names the nodes");
  ok(json.samples.length === 2, "the json has the samples");
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
