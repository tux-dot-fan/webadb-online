// The root-mode switch's decision logic.
//
// The difference between "hidden" and "unavailable" is the difference
// between a dead end and an explanation: a panel that says "this needs
// root" and shows no switch leaves the user with nothing to do, so the
// panel variant has to say why.
//
// Run: npx tsx lib/tools/root-toggle.test.ts

import { rootToggleVisibility } from "./root-toggle";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

console.log("no phone");

ok(
  rootToggleVisibility({ connected: false, rootOn: false, canGrantRoot: true }) ===
    "hidden",
  "nothing is shown without a phone",
);
ok(
  rootToggleVisibility({ connected: false, rootOn: false, canGrantRoot: false }) ===
    "hidden",
  "nothing is shown without a phone, even when root is impossible",
);

console.log("a phone that can grant root");

ok(
  rootToggleVisibility({ connected: true, rootOn: false, canGrantRoot: true }) ===
    "switch",
  "the switch is shown",
);
ok(
  rootToggleVisibility({ connected: true, rootOn: true, canGrantRoot: true }) ===
    "switch",
  "the switch is shown when root is already on",
);

console.log("a phone that cannot grant root");

ok(
  rootToggleVisibility({ connected: true, rootOn: false, canGrantRoot: false }) ===
    "unavailable",
  "the panel says the phone cannot grant root, rather than showing nothing",
);
ok(
  rootToggleVisibility({ connected: true, rootOn: true, canGrantRoot: false }) ===
    "switch",
  "root that is already on is shown as on, even if the device cannot grant it",
);

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
