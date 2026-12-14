// The device property lab's parsing and rules.
//
// The property service is easy to misread: `getprop` prints a bracket
// format that is easy to parse wrongly, and whether a property can be
// set at all depends on its prefix. Getting either wrong means the
// editor promises something the phone will refuse to do.
//
// Run: npx tsx lib/tools/device-props.test.ts

import {
  checkPropertyWrite,
  isPersistentKey,
  isReadOnlyKey,
  parseGetprop,
  parseGetpropValue,
  parsePersistentProperties,
  parseSelinuxMode,
  propertyKind,
  searchProperties,
  selinuxModeArg,
} from "./device-props";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

const GETPROP = `[ro.product.model]: [Pixel 6 Pro]
[ro.product.brand]: [google]
[ro.build.version.release]: [13]
[persist.sys.timezone]: [Europe/London]
[gsm.operator.alpha]: [Three]
[ro.boot.hardware]: [sunfish]
[debug.force_rtl.apk.version]: [3]
[sys.boot_completed]: [1]
`;

console.log("reading getprop");

{
  const properties = parseGetprop(GETPROP);
  ok(properties.length === 8, "every property is read", String(properties.length));
  ok(
    properties[0].key === "ro.product.model" &&
      properties[0].value === "Pixel 6 Pro",
    "the first property is right",
    JSON.stringify(properties[0]),
  );
  ok(
    properties[3].key === "persist.sys.timezone" &&
      properties[3].value === "Europe/London",
    "a persist property is right",
    JSON.stringify(properties[3]),
  );
  ok(
    properties.every((p) => p.key && p.value !== undefined),
    "no property has an empty key",
  );
}

{
  // A value that contains a bracket must not be cut short.
  const properties = parseGetprop("[ro.boot.bootreason]: [reboot, bootloader]\n");
  ok(
    properties[0]?.value === "reboot, bootloader",
    "a value with a comma is whole",
    JSON.stringify(properties[0]),
  );
}

{
  // An empty value is a real value: the property is set to nothing.
  const properties = parseGetprop("[ro.x]: []\n");
  ok(properties.length === 1, "an empty value is still a property");
  ok(properties[0]?.value === "", "an empty value reads as empty");
}

{
  // `getprop <key>` for a property that is not set prints nothing.
  ok(parseGetpropValue("") === "", "an unset property is empty");
  ok(
    parseGetpropValue("[ro.a]: [b]\n") === "b",
    "a single property reads right",
  );
}

{
  // Junk must not become a property.
  ok(parseGetprop("not a property\n").length === 0, "junk is ignored");
  ok(parseGetprop("").length === 0, "empty output is no properties");
}

console.log("what can be set");

ok(isReadOnlyKey("ro.product.model"), "ro. keys are read-only");
ok(!isReadOnlyKey("persist.sys.timezone"), "persist. keys are not read-only");
ok(!isReadOnlyKey("gsm.operator.alpha"), "ordinary keys are not read-only");
ok(isPersistentKey("persist.sys.timezone"), "persist. keys are persistent");
ok(!isPersistentKey("ro.product.model"), "ro. keys are not persistent");

ok(propertyKind("ro.product.model") === "read-only", "ro. is read-only");
ok(
  propertyKind("persist.sys.timezone") === "persistent",
  "persist. is persistent",
);
ok(propertyKind("gsm.operator.alpha") === "volatile", "the rest is volatile");

console.log("searching");

{
  const properties = parseGetprop(GETPROP);
  ok(searchProperties(properties, "").length === 8, "an empty search keeps all");
  ok(
    searchProperties(properties, "pixel").length === 1,
    "a search matches the value",
  );
  ok(
    searchProperties(properties, "ro.product").length === 2,
    "a search matches the key",
    String(searchProperties(properties, "ro.product").length),
  );
  ok(
    searchProperties(properties, "PIXEL").length === 1,
    "the search ignores case",
  );
  ok(
    searchProperties(properties, "three").length === 1,
    "a search matches a value in the middle",
  );
  ok(searchProperties(properties, "nothing here").length === 0, "no match is empty");
}

console.log("SELinux");

ok(parseSelinuxMode("Enforcing\n") === "Enforcing", "enforcing is read");
ok(parseSelinuxMode("Permissive\n") === "Permissive", "permissive is read");
ok(parseSelinuxMode("Disabled\n") === "Disabled", "disabled is read");
ok(parseSelinuxMode("") === "Unknown", "no output is unknown");
ok(parseSelinuxMode("garbage") === "Unknown", "garbage is unknown");

ok(selinuxModeArg("Permissive") === 0, "permissive is setenforce 0");
ok(selinuxModeArg("Enforcing") === 1, "enforcing is setenforce 1");
ok(selinuxModeArg("Disabled") === null, "disabled cannot be set");
ok(selinuxModeArg("Unknown") === null, "unknown cannot be set");

console.log("verifying a write");

{
  ok(
    checkPropertyWrite("a.b", "x", "x").status === "ok",
    "a matching value is a success",
  );
  ok(
    checkPropertyWrite("a.b", "true", "1").status === "ok",
    "a boolean the phone normalised counts as set",
  );
  ok(
    checkPropertyWrite("a.b", "yes", "1").status === "ok",
    "yes becomes 1",
  );
  const failed = checkPropertyWrite("a.b", "x", "y");
  ok(failed.status === "failed", "a different value is a failure");
  ok(
    !!failed.message,
    "a failure says what the phone reported",
    JSON.stringify(failed),
  );
}

console.log("the persistent properties file");

{
  const properties = parsePersistentProperties(
    "# comment\npersist.sys.timezone=Europe/London\npersist.sys.locale=en-GB\n",
  );
  ok(properties.length === 2, "the properties are read", String(properties.length));
  ok(
    properties[0]?.key === "persist.sys.timezone" &&
      properties[0]?.value === "Europe/London",
    "the first one is right",
    JSON.stringify(properties[0]),
  );
  ok(
    parsePersistentProperties("").length === 0,
    "an empty file has no properties",
  );
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
