/**
 * APK inspection: unpack the DEX/native pieces in the browser and expose
 * classes + ELF metadata for the App Manager's inspector.
 *
 * Only `classes*.dex` and `lib/<abi>/*.so` are decompressed; everything else
 * in the ZIP is ignored. The full bytes of the APK are still kept by the
 * caller for the "Export APK" button.
 */

import { unzipSync } from "fflate";
import { classBytecodeText, parseDex, type DexClassInfo, type ParsedDex } from "./dex";
import { parseElf, type ElfInfo } from "./elf";

export interface NativeLibraryInfo {
  /** Path inside the APK, e.g. `lib/arm64-v8a/libfoo.so`. */
  path: string;
  /** ABI directory, e.g. `arm64-v8a`. */
  abi: string;
  /** Basename, e.g. `libfoo.so`. */
  fileName: string;
  size: number;
  elf: ElfInfo;
  /** Extracted bytes — kept in memory so the user can download this .so. */
  bytes: Uint8Array;
}

export interface ApkInspection {
  classes: DexClassInfo[];
  dexFiles: ParsedDex[];
  nativeLibraries: NativeLibraryInfo[];
  warnings: string[];
  classCount: number;
  methodCount: number;
}

function dexSortKey(name: string): number {
  const m = /^classes(\d*)\.dex$/.exec(name);
  if (!m) return Number.MAX_SAFE_INTEGER;
  return m[1] ? Number.parseInt(m[1], 10) : 1;
}

function elfFormatLabel(info: ElfInfo): string {
  if (!info.isElf) return "not an ELF file";
  return `ELF${info.bits} ${info.endian}-endian · ${info.arch} · ${info.type}`;
}

export { elfFormatLabel };

/**
 * Parse all classes*.dex files and all native libraries in an APK.
 *
 * `unzipSync` is synchronous; callers should yield to paint a loading state
 * before calling it for big APKs.
 */
export function inspectApk(bytes: Uint8Array): ApkInspection {
  const warnings: string[] = [];
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes, {
      filter: (f) =>
        /^classes\d*\.dex$/.test(f.name) ||
        /^lib\/[^/]+\/[^/]+\.so$/.test(f.name),
    });
  } catch (e) {
    return {
      classes: [], dexFiles: [], nativeLibraries: [],
      warnings: [`Could not read APK archive: ${e instanceof Error ? e.message : String(e)}`],
      classCount: 0, methodCount: 0,
    };
  }

  const dexNames = Object.keys(entries)
    .filter((n) => /^classes\d*\.dex$/.test(n))
    .sort((a, b) => dexSortKey(a) - dexSortKey(b));

  const dexFiles: ParsedDex[] = dexNames.map((name, i) => parseDex(name, entries[name], i));
  for (const dex of dexFiles) {
    for (const w of dex.warnings) if (warnings.length < 12) warnings.push(w);
  }
  const classes = dexFiles.flatMap((d) => d.classes);
  classes.sort((a, b) => a.name.localeCompare(b.name));

  const soNames = Object.keys(entries)
    .filter((n) => /^lib\/[^/]+\/[^/]+\.so$/.test(n))
    .sort((a, b) => a.localeCompare(b));
  const nativeLibraries: NativeLibraryInfo[] = soNames.map((path) => {
    const parts = path.split("/");
    const abi = parts[1] ?? "";
    const fileName = parts[parts.length - 1] ?? path;
    const data = entries[path];
    const elf = parseElf(data);
    if (elf.error && warnings.length < 16) warnings.push(`${path}: ${elf.error}`);
    return { path, abi, fileName, size: data.length, elf, bytes: data };
  });

  if (dexNames.length === 0 && soNames.length === 0 && warnings.length < 16) {
    warnings.push("This APK has no classes*.dex or lib/*/*.so entries.");
  }

  const methodCount = classes.reduce((n, c) => n + c.methods.length, 0);
  return {
    classes, dexFiles, nativeLibraries, warnings,
    classCount: classes.length, methodCount,
  };
}

/** Find the parsed DEX that owns a class (class.dexIndex → dexFiles index). */
export function findDexForClass(
  inspection: ApkInspection,
  cls: DexClassInfo,
): ParsedDex | null {
  return inspection.dexFiles[cls.dexIndex] ?? null;
}

/** Full bytecode listing text for a class download. */
export function classBytecodeFor(
  inspection: ApkInspection,
  cls: DexClassInfo,
): string {
  const dex = findDexForClass(inspection, cls);
  if (!dex) return `// ${cls.name}\n// DEX source ${cls.dexName} was not parsed.`;
  return classBytecodeText(dex, cls);
}
