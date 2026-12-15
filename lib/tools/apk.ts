/**
 * The APK analyzer.
 *
 * Everything happens in the browser: the file is read with the File
 * API, unpacked with `fflate`, and every part of it is parsed here.
 * The APK is never uploaded, and the tool has no network code at all.
 *
 * What it reports
 * ---------------
 *   - the package name, the version, the SDK levels
 *   - the permissions, with the dangerous ones marked
 *   - the components: activities, services, receivers, providers
 *   - the native libraries, by architecture
 *   - the assets and the resource inventory
 *   - the signature: who signed it, and with which scheme
 */

/**
 * The permissions Android calls dangerous.
 *
 * These are the ones the platform puts behind a runtime prompt, plus
 * the ones that are dangerous without any prompt at all. The list is
 * from the platform's own permission groups; a permission that is not
 * in the list is an ordinary one.
 */
export const DANGEROUS_PERMISSIONS = new Set([
  "android.permission.ACCEPT_HANDOVER",
  "android.permission.ACCESS_BACKGROUND_LOCATION",
  "android.permission.ACCESS_COARSE_LOCATION",
  "android.permission.ACCESS_FINE_LOCATION",
  "android.permission.ACCESS_MEDIA_LOCATION",
  "android.permission.ACTIVITY_RECOGNITION",
  "android.permission.ADD_VOICEMAIL",
  "android.permission.ANSWER_PHONE_CALLS",
  "android.permission.BLUETOOTH_ADVERTISE",
  "android.permission.BLUETOOTH_CONNECT",
  "android.permission.BLUETOOTH_SCAN",
  "android.permission.BODY_SENSORS",
  "android.permission.BODY_SENSORS_BACKGROUND",
  "android.permission.CALL_PHONE",
  "android.permission.CAMERA",
  "android.permission.GET_ACCOUNTS",
  "android.permission.NEARBY_WIFI_DEVICES",
  "android.permission.POST_NOTIFICATIONS",
  "android.permission.PROCESS_OUTGOING_CALLS",
  "android.permission.READ_CALENDAR",
  "android.permission.READ_CALL_LOG",
  "android.permission.READ_CONTACTS",
  "android.permission.READ_EXTERNAL_STORAGE",
  "android.permission.READ_MEDIA_AUDIO",
  "android.permission.READ_MEDIA_IMAGES",
  "android.permission.READ_MEDIA_VIDEO",
  "android.permission.READ_PHONE_NUMBERS",
  "android.permission.READ_PHONE_STATE",
  "android.permission.READ_SMS",
  "android.permission.RECEIVE_MMS",
  "android.permission.RECEIVE_SMS",
  "android.permission.RECEIVE_WAP_PUSH",
  "android.permission.RECORD_AUDIO",
  "android.permission.SEND_SMS",
  "android.permission.USE_SIP",
  "android.permission.WRITE_CALENDAR",
  "android.permission.WRITE_CALL_LOG",
  "android.permission.WRITE_CONTACTS",
  "android.permission.WRITE_EXTERNAL_STORAGE",
]);

/** Is this permission one Android considers dangerous? */
export function isDangerousPermission(name: string): boolean {
  return DANGEROUS_PERMISSIONS.has(name);
}

/**
 * The permission groups the platform puts permissions in.
 *
 * Used to say what a permission is *for*, rather than just naming it.
 */
const PERMISSION_GROUPS: Record<string, string> = {
  // The group is matched on the permission's own name, so the
  // specific ones have to come before the general ones: READ_MEDIA_*
  // is a media permission, not a storage one.
  READ_MEDIA_IMAGES: "photos and media",
  READ_MEDIA_VIDEO: "photos and media",
  READ_MEDIA_AUDIO: "photos and media",
  READ_MEDIA_VISUAL_USER_SELECTED: "photos and media",
  MANAGE_EXTERNAL_STORAGE: "storage",
  READ_EXTERNAL_STORAGE: "storage",
  WRITE_EXTERNAL_STORAGE: "storage",
  ACCESS_BACKGROUND_LOCATION: "location",
  ACCESS_COARSE_LOCATION: "location",
  ACCESS_FINE_LOCATION: "location",
  ACCESS_MEDIA_LOCATION: "location",
  BODY_SENSORS_BACKGROUND: "body sensors",
  BODY_SENSORS: "body sensors",
  BLUETOOTH_ADVERTISE: "Bluetooth",
  BLUETOOTH_CONNECT: "Bluetooth",
  BLUETOOTH_SCAN: "Bluetooth",
  NEARBY_WIFI_DEVICES: "nearby Wi-Fi devices",
  ACTIVITY_RECOGNITION: "physical activity",
  ACCEPT_HANDOVER: "call forwarding",
  PROCESS_OUTGOING_CALLS: "call forwarding",
  CALL_PHONE: "phone",
  READ_PHONE_STATE: "phone",
  READ_PHONE_NUMBERS: "phone",
  ANSWER_PHONE_CALLS: "phone",
  READ_CALL_LOG: "call log",
  WRITE_CALL_LOG: "call log",
  ADD_VOICEMAIL: "voicemail",
  USE_SIP: "SIP calls",
  READ_SMS: "SMS",
  SEND_SMS: "SMS",
  RECEIVE_SMS: "SMS",
  RECEIVE_MMS: "SMS",
  RECEIVE_WAP_PUSH: "SMS",
  CAMERA: "camera",
  READ_CONTACTS: "contacts",
  WRITE_CONTACTS: "contacts",
  GET_ACCOUNTS: "contacts",
  RECORD_AUDIO: "microphone",
  READ_CALENDAR: "calendar",
  WRITE_CALENDAR: "calendar",
  POST_NOTIFICATIONS: "notifications",
};

/** The group a permission belongs to, when it is one of the known ones. */
export function permissionGroup(name: string): string | undefined {
  const short = name.replace("android.permission.", "");
  return PERMISSION_GROUPS[short];
}

/** A permission, as the report shows it. */
export interface ApkPermission {
  name: string;
  dangerous: boolean;
  /** The group the platform puts it in, when it knows one. */
  group?: string;
  /** The maximum SDK it was asked for, when the manifest says so. */
  maxSdkVersion?: number;
}

/** One native library. */
export interface ApkNativeLibrary {
  /** The path inside the APK. */
  path: string;
  /** The architecture folder it came from. */
  abi: string;
  /** The size in bytes. */
  size: number;
  /** The ELF machine type, when it could be read. */
  machine?: string;
}

/** The ELF machine numbers worth naming. */
const ELF_MACHINES: Record<number, string> = {
  3: "x86",
  8: "MIPS",
  20: "PowerPC",
  40: "ARM",
  62: "x86-64",
  183: "ARM64",
  243: "RISC-V",
};

/**
 * The architecture from an ELF header.
 *
 * The machine number is at offset 18 of the header, little-endian. An
 * ELF file starts with the four bytes `\\x7fELF`.
 */
export function elfMachine(bytes: Uint8Array): string | undefined {
  if (bytes.length < 20) return undefined;
  if (
    bytes[0] !== 0x7f ||
    bytes[1] !== 0x45 ||
    bytes[2] !== 0x4c ||
    bytes[3] !== 0x46
  ) {
    return undefined;
  }
  const machine = bytes[18] | (bytes[19] << 8);
  return ELF_MACHINES[machine];
}

/** The report the analyzer produces. */
export interface ApkReport {
  /** The file name. */
  fileName: string;
  /** The size in bytes. */
  fileSize: number;
  /** The package name. */
  packageName: string;
  /** The version code, as a number when it is one. */
  versionCode?: string;
  /** The version name. */
  versionName?: string;
  /** The minimum SDK the app runs on. */
  minSdkVersion?: number;
  /** The SDK the app was built against. */
  targetSdkVersion?: number;
  /** The highest SDK the app supports, when it says so. */
  maxSdkVersion?: number;
  /** The label, when it is a plain string rather than a reference. */
  label?: string;
  /** Whether the app is marked debuggable. */
  debuggable?: boolean;
  /** Whether the app allows a backup. */
  allowBackup?: boolean;
  /** Whether the app allows cleartext traffic. */
  usesCleartextTraffic?: boolean;
  /** The permissions the app asks for. */
  permissions: ApkPermission[];
  /** The activities, services, receivers and providers. */
  components: {
    activities: string[];
    services: string[];
    receivers: string[];
    providers: string[];
  };
  /** The native libraries. */
  nativeLibraries: ApkNativeLibrary[];
  /** The architectures the app ships for. */
  architectures: string[];
  /** The assets, by path. */
  assets: string[];
  /** The resources, counted by type. */
  resources: { type: string; count: number }[];
  /** The total number of files in the archive. */
  fileCount: number;
  /** The signature. */
  signature: {
    /** The schemes found: "v1", "v2", "v3". */
    schemes: string[];
    /** The certificate, when one could be read. */
    certificate?: {
      issuer: string;
      subject: string;
      notBefore: string;
      notAfter: string;
      serial: string;
      sha256: string;
      sha1: string;
    };
  };
  /** The things the tool could not read. */
  warnings: string[];
}

/**
 * Read an APK and build the report.
 *
 * The file is unpacked in memory: nothing is written to disk and
 * nothing is sent anywhere. The warnings array collects the things
 * that could not be read, so a report is never silently incomplete.
 */
export async function analyzeApk(
  fileName: string,
  bytes: Uint8Array,
): Promise<ApkReport> {
  const warnings: string[] = [];
  const { unzipSync } = await import("fflate");

  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch (e) {
    throw new Error(
      `This file could not be unpacked: ${e instanceof Error ? e.message : String(e)}`,
    );
  }

  const names = Object.keys(files);
  const report: ApkReport = {
    fileName,
    fileSize: bytes.length,
    packageName: "",
    permissions: [],
    components: { activities: [], services: [], receivers: [], providers: [] },
    nativeLibraries: [],
    architectures: [],
    assets: [],
    resources: [],
    fileCount: names.length,
    signature: { schemes: [] },
    warnings,
  };

  // ---- The manifest -------------------------------------------------
  const manifest = files["AndroidManifest.xml"];
  if (!manifest) {
    throw new Error("There is no AndroidManifest.xml in this file, so it is not an APK.");
  }

  const { parseAxml, attributeValue, findElements } = await import("./apk-xml");
  const document = parseAxml(manifest);
  const root = document.root;

  report.packageName = attributeValue(root, "package") ?? "";
  report.versionCode = attributeValue(root, "android:versionCode");
  report.versionName = attributeValue(root, "android:versionName");

  const usesSdk = findElements(root, "uses-sdk")[0];
  if (usesSdk) {
    const min = attributeValue(usesSdk, "android:minSdkVersion");
    const target = attributeValue(usesSdk, "android:targetSdkVersion");
    const max = attributeValue(usesSdk, "android:maxSdkVersion");
    if (min) report.minSdkVersion = Number(min);
    if (target) report.targetSdkVersion = Number(target);
    if (max) report.maxSdkVersion = Number(max);
  }

  const application = findElements(root, "application")[0];
  if (application) {
    report.label = attributeValue(application, "android:label");
    const debuggable = attributeValue(application, "android:debuggable");
    if (debuggable !== undefined) report.debuggable = debuggable === "true";
    const backup = attributeValue(application, "android:allowBackup");
    if (backup !== undefined) report.allowBackup = backup === "true";
    const cleartext = attributeValue(application, "android:usesCleartextTraffic");
    if (cleartext !== undefined) {
      report.usesCleartextTraffic = cleartext === "true";
    }
  }

  // ---- The permissions ----------------------------------------------
  for (const element of findElements(root, "uses-permission")) {
    const name = attributeValue(element, "android:name");
    if (!name) continue;
    if (report.permissions.some((p) => p.name === name)) continue;
    const maxSdk = attributeValue(element, "android:maxSdkVersion");
    report.permissions.push({
      name,
      dangerous: isDangerousPermission(name),
      group: permissionGroup(name),
      maxSdkVersion: maxSdk ? Number(maxSdk) : undefined,
    });
  }
  report.permissions.sort((a, b) => {
    if (a.dangerous !== b.dangerous) return a.dangerous ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  // ---- The components -------------------------------------------------
  const componentNames = (tag: string): string[] =>
    findElements(root, tag)
      .map((element) => attributeValue(element, "android:name"))
      .filter((name): name is string => !!name)
      .map((name) => (name.startsWith(".") ? report.packageName + name : name));

  report.components.activities = componentNames("activity");
  report.components.services = componentNames("service");
  report.components.receivers = componentNames("receiver");
  report.components.providers = componentNames("provider");

  // ---- The native libraries -------------------------------------------
  for (const name of names) {
    if (!name.startsWith("lib/") || !name.endsWith(".so")) continue;
    const parts = name.split("/");
    if (parts.length < 3) continue;
    report.nativeLibraries.push({
      path: name,
      abi: parts[1],
      size: files[name].length,
      machine: elfMachine(files[name]),
    });
  }
  report.architectures = Array.from(
    new Set(report.nativeLibraries.map((library) => library.abi)),
  ).sort();

  // ---- The assets -------------------------------------------------------
  report.assets = names
    .filter((name) => name.startsWith("assets/"))
    .map((name) => name.slice("assets/".length))
    .sort();

  // ---- The resources ----------------------------------------------------
  const resourceCounts = new Map<string, number>();
  for (const name of names) {
    if (!name.startsWith("res/")) continue;
    const parts = name.split("/");
    if (parts.length < 2) continue;
    // The type is the folder: `res/drawable-hdpi-v4/foo.png` is a
    // drawable, and `res/drawable/foo.xml` is a drawable too.
    const folder = parts[1];
    const type = folder.split("-")[0];
    resourceCounts.set(type, (resourceCounts.get(type) ?? 0) + 1);
  }
  report.resources = Array.from(resourceCounts.entries())
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);

  // ---- The signature -----------------------------------------------------
  const { readCertificate, readSigningBlock } = await import("./apk-cert");

  // v1: the JAR signature, when it is there.
  const v1 = names.find(
    (name) =>
      name.startsWith("META-INF/") &&
      /\.(RSA|DSA|EC)$/i.test(name),
  );
  if (v1) {
    report.signature.schemes.push("v1");
    try {
      const certificate = await readCertificate(files[v1]);
      if (certificate) report.signature.certificate = certificate;
      else warnings.push("The v1 signature file was found but no certificate could be read from it.");
    } catch {
      warnings.push("The v1 signature file could not be parsed.");
    }
  }

  // v2 and v3: the APK Signing Block.
  try {
    const block = await readSigningBlock(bytes);
    if (block) {
      report.signature.schemes.push(...block.schemes);
      if (block.certificate && !report.signature.certificate) {
        report.signature.certificate = block.certificate;
      }
    }
  } catch {
    warnings.push("The APK signing block could not be read.");
  }

  if (report.signature.schemes.length === 0) {
    warnings.push("No signature was found in this file.");
  }

  return report;
}
