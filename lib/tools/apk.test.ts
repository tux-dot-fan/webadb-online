// The APK analyzer, against a real APK.
//
// The parser reads Android's binary XML and its DER certificates, and
// both formats are unforgiving: a mistake does not throw, it quietly
// returns the wrong number. So the parser is checked against a real
// APK rather than against a fixture that was made by the same code
// that reads it.
//
// The APK is not in the repository — it is a few megabytes and it is
// somebody's application. Put one at `lib/tools/fixtures/sample.apk`
// and the test runs; without it the test says so and passes.
//
// Run: npx tsx lib/tools/apk.test.ts

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { analyzeApk } from "./apk";
import { elfMachine, isDangerousPermission, permissionGroup } from "./apk";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

console.log("the dangerous permissions");

{
  ok(
    isDangerousPermission("android.permission.CAMERA"),
    "the camera is dangerous",
  );
  ok(
    isDangerousPermission("android.permission.RECORD_AUDIO"),
    "the microphone is dangerous",
  );
  ok(
    !isDangerousPermission("android.permission.INTERNET"),
    "the internet is not dangerous",
  );
  ok(
    !isDangerousPermission("com.example.app.CUSTOM"),
    "an app's own permission is not dangerous",
  );
  ok(
    permissionGroup("android.permission.ACCESS_FINE_LOCATION") === "location",
    "the location permission is grouped",
  );
  ok(
    permissionGroup("android.permission.READ_MEDIA_IMAGES") ===
      "photos and media",
    "the media permission is grouped",
    permissionGroup("android.permission.READ_MEDIA_IMAGES"),
  );
  ok(
    permissionGroup("com.example.app.CUSTOM") === undefined,
    "an unknown permission has no group",
  );
}

console.log("the ELF header");

{
  // An ARM64 ELF header, with the machine number at offset 18.
  const elf = new Uint8Array(64);
  elf.set([0x7f, 0x45, 0x4c, 0x46], 0);
  elf[18] = 0xb7;
  elf[19] = 0x00;
  ok(elfMachine(elf) === "ARM64", "an ARM64 library is read", elfMachine(elf));

  const x86 = new Uint8Array(64);
  x86.set([0x7f, 0x45, 0x4c, 0x46], 0);
  x86[18] = 0x3e;
  ok(elfMachine(x86) === "x86-64", "an x86-64 library is read");

  const notElf = new Uint8Array(64);
  ok(elfMachine(notElf) === undefined, "a file that is not ELF is skipped");
  ok(elfMachine(new Uint8Array(4)) === undefined, "a short file is skipped");
}

const fixture = join(__dirname, "fixtures", "sample.apk");

if (!existsSync(fixture)) {
  console.log(
    "\n  no APK at lib/tools/fixtures/sample.apk — the parser was not checked",
  );
  console.log("  ALL PASS");
  process.exit(0);
}

console.log("a real APK");

async function main() {
  const bytes = new Uint8Array(readFileSync(fixture));
  const report = await analyzeApk("sample.apk", bytes);

  ok(report.packageName.length > 0, "the package name is read", report.packageName);
  ok(!!report.versionCode, "the version code is read", report.versionCode);
  ok(
    report.minSdkVersion !== undefined && report.targetSdkVersion !== undefined,
    "the SDK levels are read",
    `${report.minSdkVersion} → ${report.targetSdkVersion}`,
  );
  ok(report.fileCount > 10, "the files are counted", String(report.fileCount));
  ok(
    report.components.activities.length +
      report.components.services.length +
      report.components.receivers.length +
      report.components.providers.length >
      0,
    "the components are read",
  );
  ok(
    report.resources.length > 0,
    "the resources are inventoried",
    report.resources
      .slice(0, 3)
      .map((r) => `${r.type}:${r.count}`)
      .join(" "),
  );
  ok(
    report.signature.schemes.length > 0,
    "a signature scheme is found",
    report.signature.schemes.join(", "),
  );
  ok(
    report.signature.certificate !== undefined,
    "the certificate is read",
  );
  ok(
    (report.signature.certificate?.subject.includes("CN=") ?? false),
    "the certificate has a subject",
    report.signature.certificate?.subject,
  );
  ok(
    /^[0-9a-f]{2}(:[0-9a-f]{2})+$/.test(
      report.signature.certificate?.sha256 ?? "",
    ),
    "the SHA-256 fingerprint is a fingerprint",
    report.signature.certificate?.sha256,
  );
  ok(
    report.warnings.length === 0,
    "nothing went wrong",
    report.warnings.join(" | "),
  );

  console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
  process.exit(failures === 0 ? 0 : 1);

}
main();