/**
 * Which APKs are "preinstalled" (shipped with the OS) versus installed
 * by the user.
 *
 * The test is the APK's location on a read-only system volume, and the
 * list mirrors Android's `PackageParser.parsePackageSplitName` and the
 * system volume set in `frameworks/base/core/java/android/os/
 * Environment.java` / `core/java/android/content/pm/
 * PackageManagerService.java`:
 *
 *   • /system/app/, /system/priv-app/         (AOSP read-only image)
 *   • /system_ext/app/, /system_ext/priv-app/ (system extension, e.g. GMS)
 *   • /vendor/app/, /vendor/priv-app/         (SoC vendor, e.g. Qualcomm)
 *   • /product/app/, /product/priv-app/       (OEM product image, e.g. MIUI)
 *   • /oem/app/, /oem/priv-app/               (OEM-specific, optional)
 *
 * Everything else — `/data/app/` (user installs), `/data/user_de/0/…`,
 * manually sideloaded paths — is third-party.
 *
 * We deliberately DO NOT trust dumpsys `System app:` / `Flags=` markers:
 * those are absent or wrong on many OEM ROMs (MIUI/HyperOS, ColorOS,
 * OneUI), which misclassifies every package as third-party.
 */

export const SYSTEM_PATH_PREFIXES: readonly string[] = [
  "/system/app/",
  "/system/priv-app/",
  "/system_ext/app/",
  "/system_ext/priv-app/",
  "/vendor/app/",
  "/vendor/priv-app/",
  "/product/app/",
  "/product/priv-app/",
  "/oem/app/",
  "/oem/priv-app/",
];

/** True when the APK lives on a read-only system volume. */
export function isSystemPackage(apkPath: string): boolean {
  for (const prefix of SYSTEM_PATH_PREFIXES) {
    if (apkPath.startsWith(prefix)) return true;
  }
  return false;
}
