/**
 * Charging-control catalogue and pure helpers.
 *
 * The System Monitor's power card can pause charging before a measurement:
 * a charger adds current to the battery rail, so the "power" figure while
 * charging is the power going into the battery, not the device's own draw.
 *
 * Android exposes no public API for this. Rooted devices publish vendor
 * sysfs switches under /sys/class/power_supply (or a few vendor paths),
 * with different filenames and opposite polarities. The list below is a
 * curated subset of the switches used by ACC / Battery Charge Limit and
 * the mobile-proxy-farm phone notes; see `CHARGING_METHODS` docs.
 */

export interface ChargingDeviceInfo {
  manufacturer: string;
  brand: string;
  model: string;
  device: string;
  platform: string;
  hardware: string;
  release: string;
  sdk: string;
  uid: number;
  su: string;
}

export interface ChargingNodeDef {
  /** Stable id; also used by the platform preference lists. */
  id: string;
  /** Absolute sysfs/procfs path. */
  path: string;
  /** Filename-ish label shown in the UI. */
  label: string;
  /** Value that enables charging. */
  onValue: string;
  /** Value that stops charging. */
  offValue: string;
  /** Platforms / models this node is known or commonly used on. */
  tags: string[];
  /** One-line English caveat; UI can show it next to the radio row. */
  note?: string;
}

export interface ChargingNode extends ChargingNodeDef {
  exists: boolean;
  /** Value read from the node right now. */
  value: string;
  /** Whether the current shell (uid) can write it. */
  writable: boolean;
  /** Parsed current state, or null when the value is not recognised. */
  enabled: boolean | null;
}

export interface ChargingInterfaceNode {
  name: string;
  value: string;
  writable: boolean;
}

export interface ChargingProbe {
  device: ChargingDeviceInfo;
  candidates: ChargingNode[];
  /** Best candidate for this device, even when it is not writable. */
  selected: ChargingNode | null;
  /** Every readable file under Xiaomi's xm_power charge_interface dir. */
  xmPowerNodes: ChargingInterfaceNode[];
}

export const CHARGING_METHODS: ChargingNodeDef[] = [
  {
    id: "xm_power/charge_enable",
    path: "/sys/class/xm_power/charger/charge_interface/charge_enable",
    label: "xm_power/charge_enable",
    onValue: "qsc all 1",
    offValue: "qsc all 0",
    tags: ["Xiaomi", "Redmi", "POCO", "Surge MCA"],
    note: "Xiaomi Surge MCA voter switch. Writes '<voter> all 1' to resume and '<voter> all 0' to stop; the node's current voter is reused, qsc by default.",
  },
  {
    id: "xm_power/input_suspend",
    path: "/sys/class/xm_power/charger/charge_interface/input_suspend",
    label: "xm_power/input_suspend",
    onValue: "shell all 0",
    offValue: "shell all 1",
    tags: ["Xiaomi", "Redmi", "POCO", "Surge MCA"],
    note: "Xiaomi MCA input-suspend voter. Uses the voter name already present in the node if there is one; otherwise the shell voter.",
  },
  {
    id: "battery/charging_enabled",
    path: "/sys/class/power_supply/battery/charging_enabled",
    label: "charging_enabled",
    onValue: "1",
    offValue: "0",
    tags: ["Qualcomm", "Google", "Xiaomi", "OnePlus", "Motorola", "MediaTek", "Sony", "Nothing"],
    note: "Most common Android charging switch (1 = charging, 0 = stopped).",
  },
  {
    id: "battery/battery_charging_enabled",
    path: "/sys/class/power_supply/battery/battery_charging_enabled",
    label: "battery_charging_enabled",
    onValue: "1",
    offValue: "0",
    tags: ["Qualcomm", "Motorola", "older kernels"],
    note: "Older Qualcomm / Motorola switch (1 = charging, 0 = stopped).",
  },
  {
    id: "battery/charge_enabled",
    path: "/sys/class/power_supply/battery/charge_enabled",
    label: "charge_enabled",
    onValue: "1",
    offValue: "0",
    tags: ["Qualcomm", "vendor kernels"],
  },
  {
    id: "battery/charge_enable",
    path: "/sys/class/power_supply/battery/charge_enable",
    label: "charge_enable",
    onValue: "1",
    offValue: "0",
    tags: ["Qualcomm", "Xiaomi"],
  },
  {
    id: "battery/charging_enable",
    path: "/sys/class/power_supply/battery/charging_enable",
    label: "charging_enable",
    onValue: "1",
    offValue: "0",
    tags: ["Xiaomi", "vendor kernels"],
  },
  {
    id: "battery/input_suspend",
    path: "/sys/class/power_supply/battery/input_suspend",
    label: "input_suspend",
    onValue: "0",
    offValue: "1",
    tags: ["Qualcomm", "Xiaomi", "OnePlus", "Motorola"],
    note: "Reversed polarity: 0 = charging, 1 = charge input suspended.",
  },
  {
    id: "battery/charge_disable",
    path: "/sys/class/power_supply/battery/charge_disable",
    label: "charge_disable",
    onValue: "0",
    offValue: "1",
    tags: ["Google Pixel", "Samsung", "vendor kernels"],
    note: "Reversed polarity: 0 = charging, 1 = charging disabled.",
  },
  {
    id: "battery/store_mode",
    path: "/sys/class/power_supply/battery/store_mode",
    label: "store_mode",
    onValue: "0",
    offValue: "1",
    tags: ["Samsung"],
    note: "Samsung: stops charging but keeps external power, so the battery holds near its current level.",
  },
  {
    id: "battery/batt_slate_mode",
    path: "/sys/class/power_supply/battery/batt_slate_mode",
    label: "batt_slate_mode",
    onValue: "0",
    offValue: "1",
    tags: ["Samsung"],
    note: "Samsung fallback. Some kernels then report the charger as unplugged.",
  },
  {
    id: "battery/restricted_charging",
    path: "/sys/class/power_supply/battery/restricted_charging",
    label: "restricted_charging",
    onValue: "0",
    offValue: "1",
    tags: ["Samsung"],
  },
  {
    id: "battery/op_disable_charge",
    path: "/sys/class/power_supply/battery/op_disable_charge",
    label: "op_disable_charge",
    onValue: "0",
    offValue: "1",
    tags: ["OnePlus", "Oppo", "Realme"],
    note: "Oplus/OnePlus charging switch (0 = charging, 1 = disabled).",
  },
  {
    id: "battery/ChargerEnable",
    path: "/sys/class/power_supply/battery/ChargerEnable",
    label: "ChargerEnable",
    onValue: "1",
    offValue: "0",
    tags: ["vendor kernels"],
  },
  {
    id: "battery/charger_control",
    path: "/sys/class/power_supply/battery/charger_control",
    label: "charger_control",
    onValue: "1",
    offValue: "0",
    tags: ["vendor kernels"],
  },
  {
    id: "huawei_charger/enable_charger",
    path: "/sys/devices/platform/huawei_charger/enable_charger",
    label: "enable_charger",
    onValue: "1",
    offValue: "0",
    tags: ["Huawei", "Honor"],
  },
  {
    id: "google/charge_disable",
    path: "/sys/devices/platform/soc/soc:google,charger/charge_disable",
    label: "google,charger/charge_disable",
    onValue: "0",
    offValue: "1",
    tags: ["Google Pixel"],
    note: "Pixel platform charger driver (0 = charging, 1 = disabled).",
  },
  {
    id: "google/input_suspend",
    path: "/sys/kernel/debug/google_charger/input_suspend",
    label: "google_charger/input_suspend",
    onValue: "0",
    offValue: "1",
    tags: ["Google Pixel"],
    note: "Pixel debugfs fallback; needs debugfs mounted.",
  },
  {
    id: "qcom/input_suspend",
    path: "/sys/class/qcom-battery/input_suspend",
    label: "qcom-battery/input_suspend",
    onValue: "0",
    offValue: "1",
    tags: ["Qualcomm PMIC"],
  },
  {
    id: "pmic_glink/force_charger_suspend",
    path: "/sys/devices/platform/soc/soc:qcom,pmic_glink/soc:qcom,pmic_glink:qcom,battery_charger/force_charger_suspend",
    label: "force_charger_suspend",
    onValue: "0",
    offValue: "1",
    tags: ["Qualcomm PMIC GLINK"],
  },
  {
    id: "mtk/en_power_path",
    path: "/proc/mtk_battery_cmd/en_power_path",
    label: "mtk_battery_cmd/en_power_path",
    onValue: "1",
    offValue: "0",
    tags: ["MediaTek"],
    note: "MediaTek battery command interface (1 = power path on, 0 = off).",
  },
  {
    id: "mtk/disable_charger",
    path: "/sys/devices/platform/mt-battery/disable_charger",
    label: "mt-battery/disable_charger",
    onValue: "0",
    offValue: "1",
    tags: ["MediaTek"],
  },
  {
    id: "lge/charging_enable",
    path: "/sys/devices/platform/lge-unified-nodes/charging_enable",
    label: "lge/charging_enable",
    onValue: "1",
    offValue: "0",
    tags: ["LG"],
  },
];

const PREFERENCE_RULES: { name: string; test: (d: ChargingDeviceInfo) => boolean; order: string[] }[] = [
  {
    name: "Samsung",
    test: (d) => /samsung/i.test(`${d.manufacturer} ${d.brand}`),
    order: [
      "battery/store_mode",
      "battery/batt_slate_mode",
      "battery/charging_enabled",
      "battery/restricted_charging",
      "battery/charge_disable",
      "battery/battery_charging_enabled",
    ],
  },
  {
    name: "Google Pixel",
    test: (d) => /google|pixel/i.test(`${d.manufacturer} ${d.brand} ${d.model}`),
    order: [
      "google/charge_disable",
      "battery/charge_disable",
      "google/input_suspend",
      "battery/charging_enabled",
      "battery/input_suspend",
    ],
  },
  {
    name: "Xiaomi",
    test: (d) => /xiaomi|redmi|poco/i.test(`${d.manufacturer} ${d.brand} ${d.model}`),
    order: [
      "xm_power/charge_enable",
      "xm_power/input_suspend",
      "battery/charging_enabled",
      "battery/charge_enable",
      "battery/charging_enable",
      "battery/input_suspend",
      "battery/charge_disable",
      "battery/battery_charging_enabled",
    ],
  },
  {
    name: "OnePlus / Oppo / Realme",
    test: (d) => /oneplus|oppo|realme/i.test(`${d.manufacturer} ${d.brand} ${d.model}`),
    order: [
      "battery/charging_enabled",
      "battery/op_disable_charge",
      "battery/input_suspend",
      "battery/battery_charging_enabled",
    ],
  },
  {
    name: "Motorola",
    test: (d) => /motorola|moto/i.test(`${d.manufacturer} ${d.brand} ${d.model}`),
    order: [
      "battery/battery_charging_enabled",
      "battery/charging_enabled",
      "battery/input_suspend",
      "battery/charge_disable",
    ],
  },
  {
    name: "Huawei / Honor",
    test: (d) => /huawei|honor/i.test(`${d.manufacturer} ${d.brand} ${d.model}`),
    order: [
      "huawei_charger/enable_charger",
      "battery/charging_enabled",
      "battery/battery_charging_enabled",
      "battery/input_suspend",
    ],
  },
  {
    name: "MediaTek",
    test: (d) => /mt\d|mediatek|mtk/i.test(`${d.platform} ${d.hardware} ${d.manufacturer} ${d.model}`),
    order: [
      "battery/charging_enabled",
      "battery/input_suspend",
      "mtk/disable_charger",
      "mtk/en_power_path",
      "battery/battery_charging_enabled",
    ],
  },
  {
    name: "LG",
    test: (d) => /lge|lg/i.test(`${d.manufacturer} ${d.brand}`),
    order: [
      "lge/charging_enable",
      "battery/charging_enabled",
      "battery/battery_charging_enabled",
      "battery/input_suspend",
    ],
  },
];

const GENERIC_ORDER = [
  "battery/charging_enabled",
  "battery/battery_charging_enabled",
  "battery/charge_enabled",
  "battery/charge_enable",
  "battery/charging_enable",
  "battery/charge_disable",
  "battery/input_suspend",
  "battery/store_mode",
  "battery/batt_slate_mode",
  "battery/ChargerEnable",
  "battery/charger_control",
  "battery/charging_state",
];

const METHOD_BY_ID = new Map(CHARGING_METHODS.map((m) => [m.id, m]));

function chargingValueMatches(spec: string, actual: string): boolean {
  if (actual === spec) return true;
  const specTokens = spec.trim().split(/\s+/);
  // Command-style MCA switches read back a shortened form such as
  // "qsc 0" after writing "qsc all 0"; compare the final state token.
  if (specTokens.length < 2) return false;
  const actualTokens = actual.trim().split(/\s+/);
  return actualTokens[actualTokens.length - 1] === specTokens[specTokens.length - 1];
}

export function chargingNodeEnabled(def: Pick<ChargingNodeDef, "onValue" | "offValue">, value: string): boolean | null {
  const v = value.trim();
  if (!v) return null;
  if (chargingValueMatches(def.offValue, v)) return false;
  if (chargingValueMatches(def.onValue, v)) return true;
  return null;
}

export function pickChargingNode(
  device: ChargingDeviceInfo,
  candidates: ChargingNode[],
): ChargingNode | null {
  if (candidates.length === 0) return null;
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const rules = PREFERENCE_RULES.filter((r) => r.test(device));
  for (const rule of rules) {
    for (const id of rule.order) {
      const hit = byId.get(id);
      if (hit) return hit;
    }
  }
  for (const id of GENERIC_ORDER) {
    const hit = byId.get(id);
    if (hit) return hit;
  }
  return candidates[0] ?? null;
}

export function parseChargingDeviceProps(out: string): ChargingDeviceInfo {
  const props: Record<string, string> = {};
  let uid = 2000;
  let su = "";
  for (const raw of out.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("PROP|")) {
      const eq = line.indexOf("=", 5);
      if (eq > 0) props[line.slice(5, eq)] = line.slice(eq + 1).trim();
    } else if (line.startsWith("UID|")) {
      const n = Number(line.slice(4).trim());
      if (Number.isFinite(n)) uid = n;
    } else if (line.startsWith("SU|")) {
      su = line.slice(3).trim();
    }
  }
  return {
    manufacturer: props["ro.product.manufacturer"] || "",
    brand: props["ro.product.brand"] || "",
    model: props["ro.product.model"] || "",
    device: props["ro.product.device"] || "",
    platform: props["ro.board.platform"] || "",
    hardware: props["ro.hardware"] || "",
    release: props["ro.build.version.release"] || "",
    sdk: props["ro.build.version.sdk"] || "",
    uid,
    su,
  };
}

export function parseChargingNodes(out: string): ChargingNode[] {
  const nodes: ChargingNode[] = [];
  const seen = new Set<string>();
  for (const raw of out.split("\n")) {
    const line = raw.trimEnd();
    if (!line.startsWith("NODE|")) continue;
    const parts = line.split("|");
    if (parts.length < 4) continue;
    const p = parts[1];
    if (seen.has(p)) continue;
    const def = CHARGING_METHODS.find((m) => m.path === p);
    if (!def) continue;
    seen.add(p);
    const value = parts[3].trim();
    nodes.push({
      ...def,
      exists: true,
      value,
      writable: parts[2] === "1",
      enabled: chargingNodeEnabled(def, value),
    });
  }
  return nodes;
}

/**
 * Pick the value to write for a switch.
 *
 * Most switches are plain 0/1. Xiaomi MCA switches instead take
 * `[voter_client] [target] [state]`; voter names are chosen by the
 * caller (qsc, micharge, shell, bypass…). When the node already reports a
 * voter, reuse it so the write releases the same voter slot instead of
 * creating a second competing one.
 */
export function chargingNodeWriteValue(
  def: Pick<ChargingNodeDef, "onValue" | "offValue">,
  enable: boolean,
  currentValue = "",
): string {
  const spec = enable ? def.onValue : def.offValue;
  const specTokens = spec.trim().split(/\s+/);
  if (specTokens.length < 2) return spec;
  const actualTokens = currentValue.trim().split(/\s+/);
  const first = actualTokens[0] ?? "";
  const hasVoter =
    actualTokens.length >= 2 && first !== "" && !/^\d+$/.test(first);
  if (!hasVoter) return spec;
  const state = specTokens[specTokens.length - 1];
  return `${first} all ${state}`;
}

export function parseChargingXmNodes(out: string): ChargingInterfaceNode[] {
  const nodes: ChargingInterfaceNode[] = [];
  const seen = new Set<string>();
  for (const raw of out.split("\n")) {
    const line = raw.trimEnd();
    if (!line.startsWith("XM|")) continue;
    const parts = line.split("|");
    if (parts.length < 4) continue;
    const name = parts[1].trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    nodes.push({
      name,
      writable: parts[2] === "1",
      value: parts[3].trim(),
    });
  }
  return nodes;
}

export function describeChipset(device: ChargingDeviceInfo): string {
  const p = `${device.platform} ${device.hardware}`.toLowerCase();
  let family = "";
  if (/taro|kalama|pineapple|sun|crow|lahaina|lanai|holi|bengal|sdm|msm|qcom|snapdragon/.test(p)) {
    family = "Qualcomm Snapdragon";
  } else if (/mt\d|mediatek|mtk/.test(p)) {
    family = "MediaTek";
  } else if (/exynos|universal\d/.test(p)) {
    family = "Samsung Exynos";
  } else if (/tensor|gs\d/.test(p)) {
    family = "Google Tensor";
  } else if (/kirin|hi\d/.test(p)) {
    family = "HiSilicon Kirin";
  } else if (/rk\d|rockchip/.test(p)) {
    family = "Rockchip";
  } else if (/tegra/.test(p)) {
    family = "NVIDIA Tegra";
  }
  if (family && device.platform) return `${family} · ${device.platform}`;
  return device.platform || device.hardware || family || "Unknown";
}

export function chargingDeviceLabel(device: ChargingDeviceInfo): string {
  const name = [device.manufacturer, device.model].filter(Boolean).join(" ").trim();
  return name || device.device || "Unknown device";
}

export function chargingNodeDef(id: string): ChargingNodeDef | undefined {
  return METHOD_BY_ID.get(id);
}
