// The rules behind drag-to-move.
//
// These are pure functions — no device, no DOM — so the interesting
// cases (moving a folder into itself, onto a name that is already
// taken, and rewriting the pins after a folder changes its path) can be
// checked directly.
//
// Run: npx tsx lib/file-move.test.ts

import {
  childPath,
  isUnder,
  normalizeDir,
  parentOf,
  planMove,
  remapPins,
} from "./file-move";

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

console.log("file move rules");

/* ── paths ─────────────────────────────────────────────────────────────── */

ok(normalizeDir("/sdcard/DCIM/") === "/sdcard/DCIM", "trailing slash is dropped");
ok(normalizeDir("/") === "/", "the root stays the root");
ok(parentOf("/sdcard/DCIM") === "/sdcard", "parent of a nested path");
ok(parentOf("/sdcard") === "/", "parent of a top-level path");
ok(parentOf("/") === "/", "the root is its own parent");
ok(childPath("/sdcard", "a.txt") === "/sdcard/a.txt", "child path");
ok(childPath("/", "a.txt") === "/a.txt", "child of the root");

ok(isUnder("/sdcard/a", "/sdcard/a/b"), "a folder is under itself");
ok(isUnder("/sdcard/a", "/sdcard/a"), "a folder is under its own path");
ok(!isUnder("/sdcard/a", "/sdcard/ab"), "a sibling with a shared prefix is not under");
ok(!isUnder("/sdcard/a", "/sdcard"), "a parent is not under its child");

/* ── planMove ──────────────────────────────────────────────────────────── */

const file = { path: "/sdcard/a.txt", name: "a.txt", isDirectory: false };
const dir = { path: "/sdcard/DCIM", name: "DCIM", isDirectory: true };

ok(planMove([file], "/sdcard/Download", []).ok, "a plain move is allowed");
ok(
  planMove([file], "/sdcard/Download", ["a.txt"]).refusal === "name-conflict",
  "a name that is already taken is refused",
);
ok(
  planMove([file], "/sdcard/Download", ["a.txt"]).conflictName === "a.txt",
  "the refusal names the clash",
);
ok(
  planMove([file], "/sdcard", []).refusal === "already-there",
  "dropping a file back where it came from does nothing",
);
ok(
  planMove([dir], "/sdcard/DCIM/Camera", []).refusal === "into-itself",
  "a folder cannot be moved into its own subtree",
);
ok(
  planMove([dir], "/sdcard/DCIM", []).refusal === "into-itself",
  "a folder cannot be moved into itself",
);
ok(
  planMove([{ path: "/sdcard/DCIM", name: "DCIM", isDirectory: false }], "/sdcard/DCIM/Camera", []).ok,
  "a file with a folder's name may still move into that folder's path",
);
ok(
  planMove([file], "/sdcard/Download", []).ok &&
    planMove([file, dir], "/sdcard/Download", []).ok,
  "several entries move together",
);

/* ── remapPins ─────────────────────────────────────────────────────────── */

ok(
  JSON.stringify(remapPins(["/sdcard/DCIM"], "/sdcard/DCIM", "/sdcard/Pictures/DCIM")) ===
    JSON.stringify(["/sdcard/Pictures/DCIM"]),
  "a pin on the moved folder follows it",
);
ok(
  JSON.stringify(
    remapPins(["/sdcard/DCIM/Camera"], "/sdcard/DCIM", "/sdcard/Pictures/DCIM"),
  ) === JSON.stringify(["/sdcard/Pictures/DCIM/Camera"]),
  "a pin inside the moved folder follows it too",
);
ok(
  JSON.stringify(remapPins(["/sdcard/Download"], "/sdcard/DCIM", "/sdcard/Pictures/DCIM")) ===
    JSON.stringify(["/sdcard/Download"]),
  "an unrelated pin is left alone",
);
ok(
  JSON.stringify(remapPins(["/sdcard/DCIMx"], "/sdcard/DCIM", "/sdcard/Pictures/DCIM")) ===
    JSON.stringify(["/sdcard/DCIMx"]),
  "a sibling with a shared prefix is left alone",
);

if (failures > 0) {
  console.error(`\n${failures} file-move check(s) failed.`);
  process.exit(1);
}
console.log("\nAll file-move checks passed.");
