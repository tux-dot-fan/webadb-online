// Key mapping config export / import round-trip and rejection cases.
//
// Run: npx tsx lib/scrcpy/keymap-export.test.ts
import assert from "node:assert/strict";
import { buildKeymapExport, parseKeymapExport } from "./keymap-export";

const mappings = [
  { id: "1", code: "KeyW", label: "W", x: 0.5, y: 0.2 },
  { id: "2", code: "KeyW+D", label: "W+D", x: 0.6, y: 0.3, codes: ["KeyW", "KeyD"] },
  { id: "3", code: "mouse:0", label: "LMB", x: 0.86, y: 0.74 },
];
const text = JSON.stringify(
  buildKeymapExport(mappings, { resolution: "1280x720", sensitivity: 1.2 }),
);
const parsed = parseKeymapExport(text);
assert.deepEqual(parsed.mappings, mappings);
assert.equal(parsed.resolution, "1280x720");
assert.equal(parsed.mouseSensitivity, 1.2);

assert.throws(() => parseKeymapExport("{}"), /bad-format/);
assert.throws(() => parseKeymapExport("not json"), /not-json/);
assert.throws(
  () =>
    parseKeymapExport(
      JSON.stringify({ format: "webadb-game-mirror-keymap", version: 1, mappings: [] }),
    ),
  /empty/,
);
console.log("ok   keymap export/import");
