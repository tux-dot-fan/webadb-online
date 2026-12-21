/**
 * A small, dependency-free ELF reader for the native libraries inside an APK.
 *
 * It reports what a developer wants to know before opening a disassembler:
 * the word size, byte order, architecture, shared-object type, SONAME,
 * DT_NEEDED dependencies, sections, and the .dynsym / .symtab symbol tables.
 * It never executes anything and only reads the bytes it is given.
 */

export interface ElfSymbol {
  name: string;
  value: number;
  size: number;
  type: string;
  bind: string;
  visibility: string;
  section: string;
}

export interface ElfSymbolTable {
  /** ".dynsym" or ".symtab". */
  name: string;
  symbols: ElfSymbol[];
}

export interface ElfSection {
  name: string;
  type: string;
  size: number;
  offset: number;
  addr: number;
}

export interface ElfInfo {
  isElf: boolean;
  bits: 32 | 64;
  endian: "little" | "big";
  abi: string;
  type: string;
  arch: string;
  machine: number;
  soname: string | null;
  needed: string[];
  sections: ElfSection[];
  symbolTables: ElfSymbolTable[];
  /** True when there is no .symtab (local/debug symbols have been removed). */
  stripped: boolean;
  error?: string;
}

const MACHINES: Record<number, string> = {
  2: "SPARC",
  3: "x86",
  8: "MIPS",
  20: "PowerPC",
  21: "PowerPC64",
  40: "ARM",
  42: "SuperH",
  62: "x86-64",
  183: "AArch64",
  243: "RISC-V",
  247: "BPF",
};

const TYPES: Record<number, string> = {
  0: "NONE",
  1: "REL (object)",
  2: "EXEC (executable)",
  3: "DYN (shared object)",
  4: "CORE",
};

const ABI_NAMES: Record<number, string> = {
  0: "System V",
  1: "HP-UX",
  2: "NetBSD",
  3: "Linux",
  6: "Solaris",
  7: "AIX",
  8: "IRIX",
  9: "FreeBSD",
  12: "OpenBSD",
};

const SECTION_TYPES: Record<number, string> = {
  0: "NULL",
  1: "PROGBITS",
  2: "SYMTAB",
  3: "STRTAB",
  4: "RELA",
  5: "HASH",
  6: "DYNAMIC",
  7: "NOTE",
  8: "NOBITS",
  9: "REL",
  10: "SHLIB",
  11: "DYNSYM",
  14: "INIT_ARRAY",
  15: "FINI_ARRAY",
  16: "PREINIT_ARRAY",
  17: "GROUP",
  18: "SYMTAB_SHNDX",
};

const SYMBOL_TYPES: Record<number, string> = {
  0: "NOTYPE",
  1: "OBJECT",
  2: "FUNC",
  3: "SECTION",
  4: "FILE",
  5: "COMMON",
  6: "TLS",
  10: "IFUNC",
};

const SYMBOL_BINDS: Record<number, string> = {
  0: "LOCAL",
  1: "GLOBAL",
  2: "WEAK",
  10: "UNIQUE",
};

const SYMBOL_VISIBILITY: Record<number, string> = {
  0: "DEFAULT",
  1: "INTERNAL",
  2: "HIDDEN",
  3: "PROTECTED",
};

function inBounds(bytes: Uint8Array, offset: number, size: number): boolean {
  return offset >= 0 && size >= 0 && offset + size <= bytes.length;
}

function readU16(bytes: Uint8Array, offset: number, le: boolean): number {
  if (!inBounds(bytes, offset, 2)) return 0;
  return le
    ? bytes[offset] | (bytes[offset + 1] << 8)
    : (bytes[offset] << 8) | bytes[offset + 1];
}

function readU32(bytes: Uint8Array, offset: number, le: boolean): number {
  if (!inBounds(bytes, offset, 4)) return 0;
  if (le) {
    return (
      (bytes[offset] |
        (bytes[offset + 1] << 8) |
        (bytes[offset + 2] << 16) |
        (bytes[offset + 3] << 24)) >>>
      0
    );
  }
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readU64(bytes: Uint8Array, offset: number, le: boolean): number {
  const lo = readU32(bytes, le ? offset : offset + 4, le);
  const hi = readU32(bytes, le ? offset + 4 : offset, le);
  return hi * 0x100000000 + lo;
}

function readCString(bytes: Uint8Array, offset: number): string {
  if (offset < 0 || offset >= bytes.length) return "";
  let end = offset;
  while (end < bytes.length && bytes[end] !== 0) end++;
  try {
    return new TextDecoder("utf-8").decode(bytes.subarray(offset, end));
  } catch {
    return "";
  }
}

function emptyInfo(error: string): ElfInfo {
  return {
    isElf: false,
    bits: 32,
    endian: "little",
    abi: "",
    type: "",
    arch: "",
    machine: 0,
    soname: null,
    needed: [],
    sections: [],
    symbolTables: [],
    stripped: true,
    error,
  };
}

/** Parse an ELF header + section table + symbol tables. */
export function parseElf(bytes: Uint8Array): ElfInfo {
  if (bytes.length < 16 ||
      bytes[0] !== 0x7f || bytes[1] !== 0x45 ||
      bytes[2] !== 0x4c || bytes[3] !== 0x46) {
    return emptyInfo("Not an ELF file");
  }

  const bits: 32 | 64 = bytes[4] === 2 ? 64 : 32;
  if (bytes[4] !== 1 && bytes[4] !== 2) {
    return emptyInfo(`Unknown ELF class byte ${bytes[4]}`);
  }
  const endian: "little" | "big" = bytes[5] === 2 ? "big" : "little";
  if (bytes[5] !== 1 && bytes[5] !== 2) {
    return emptyInfo(`Unknown ELF byte order ${bytes[5]}`);
  }
  const le = endian === "little";
  const machine = readU16(bytes, 18, le);
  const type = TYPES[readU16(bytes, 16, le)] ?? `type ${readU16(bytes, 16, le)}`;
  const abiByte = bytes[7];
  const info: ElfInfo = {
    isElf: true,
    bits,
    endian,
    abi: ABI_NAMES[abiByte] ?? `ABI ${abiByte}`,
    type,
    arch: MACHINES[machine] ?? `machine ${machine}`,
    machine,
    soname: null,
    needed: [],
    sections: [],
    symbolTables: [],
    stripped: true,
  };

  try {
    const shoff = bits === 64 ? readU64(bytes, 40, le) : readU32(bytes, 32, le);
    const shentsize = readU16(bytes, bits === 64 ? 58 : 46, le) || (bits === 64 ? 64 : 40);
    const shnum = readU16(bytes, bits === 64 ? 60 : 48, le);
    const shstrndx = readU16(bytes, bits === 64 ? 62 : 50, le);

    if (shoff === 0 || shnum === 0 || !Number.isSafeInteger(shnum)) return info;

    interface RawSection {
      nameOff: number;
      type: number;
      flags: number;
      addr: number;
      offset: number;
      size: number;
      link: number;
      entsize: number;
    }

    const raw: RawSection[] = [];
    for (let i = 0; i < shnum; i++) {
      const o = shoff + i * shentsize;
      if (!inBounds(bytes, o, bits === 64 ? 64 : 40)) break;
      if (bits === 64) {
        raw.push({
          nameOff: readU32(bytes, o, le),
          type: readU32(bytes, o + 4, le),
          flags: readU32(bytes, o + 8, le),
          addr: readU64(bytes, o + 16, le),
          offset: readU64(bytes, o + 24, le),
          size: readU64(bytes, o + 32, le),
          link: readU32(bytes, o + 40, le),
          entsize: readU64(bytes, o + 56, le),
        });
      } else {
        raw.push({
          nameOff: readU32(bytes, o, le),
          type: readU32(bytes, o + 4, le),
          flags: readU32(bytes, o + 8, le),
          addr: readU32(bytes, o + 12, le),
          offset: readU32(bytes, o + 16, le),
          size: readU32(bytes, o + 20, le),
          link: readU32(bytes, o + 24, le),
          entsize: readU32(bytes, o + 36, le),
        });
      }
    }

    const shstr = raw[shstrndx];
    const shstrBytes = shstr && inBounds(bytes, shstr.offset, shstr.size)
      ? bytes.subarray(shstr.offset, shstr.offset + shstr.size)
      : null;

    const names = raw.map((s) =>
      shstrBytes ? readCString(shstrBytes, s.nameOff) : "",
    );

    info.sections = raw
      .map((s, i) => ({
        name: names[i],
        type: SECTION_TYPES[s.type] ?? `0x${s.type.toString(16)}`,
        size: s.size,
        offset: s.offset,
        addr: s.addr,
      }))
      .filter((s) => s.name !== "" || s.type !== "NULL");

    // Symbol tables. sh_link points at the matching string table.
    for (let i = 0; i < raw.length; i++) {
      const s = raw[i];
      if (s.type !== 2 && s.type !== 11) continue;
      const strSec = raw[s.link];
      if (!strSec || !inBounds(bytes, strSec.offset, strSec.size)) continue;
      const strtab = bytes.subarray(strSec.offset, strSec.offset + strSec.size);
      const entrySize = s.entsize || (bits === 64 ? 24 : 16);
      if (entrySize <= 0) continue;
      const count = Math.floor(s.size / entrySize);
      const symbols: ElfSymbol[] = [];
      for (let n = 0; n < count; n++) {
        const o = s.offset + n * entrySize;
        if (!inBounds(bytes, o, entrySize)) break;
        let nameOff: number;
        let value: number;
        let size: number;
        let infoByte: number;
        let other: number;
        let shndx: number;
        if (bits === 64) {
          nameOff = readU32(bytes, o, le);
          infoByte = bytes[o + 4];
          other = bytes[o + 5];
          shndx = readU16(bytes, o + 6, le);
          value = readU64(bytes, o + 8, le);
          size = readU64(bytes, o + 16, le);
        } else {
          nameOff = readU32(bytes, o, le);
          value = readU32(bytes, o + 4, le);
          size = readU32(bytes, o + 8, le);
          infoByte = bytes[o + 12];
          other = bytes[o + 13];
          shndx = readU16(bytes, o + 14, le);
        }
        if (n === 0) continue; // STN_UNDEF null symbol
        const name = readCString(strtab, nameOff);
        const typeCode = infoByte & 0xf;
        const bindCode = infoByte >> 4;
        const visibilityCode = other & 0x3;
        let section = "";
        if (shndx === 0) section = "UND";
        else if (shndx === 0xfff1) section = "ABS";
        else if (shndx === 0xfff2) section = "COMMON";
        else if (shndx < names.length) section = names[shndx];
        symbols.push({
          name,
          value,
          size,
          type: SYMBOL_TYPES[typeCode] ?? String(typeCode),
          bind: SYMBOL_BINDS[bindCode] ?? String(bindCode),
          visibility: SYMBOL_VISIBILITY[visibilityCode] ?? String(visibilityCode),
          section,
        });
      }
      info.symbolTables.push({
        name: names[i] || (s.type === 11 ? ".dynsym" : ".symtab"),
        symbols,
      });
    }

    const hasSymtab = info.symbolTables.some((t) => t.name === ".symtab");
    info.stripped = !hasSymtab;

    // Dynamic section: DT_NEEDED + DT_SONAME. Most Android .so files carry
    // sections; if a file has no section table we still show its format,
    // size, and symbol tables, but cannot resolve the dynamic string table.
    const dynIndex = raw.findIndex((s, idx) => s.type === 6 || names[idx] === ".dynamic");
    if (dynIndex >= 0) {
      const dyn = raw[dynIndex];
      const strSec = raw[dyn.link] ?? raw.find((_, idx) => names[idx] === ".dynstr");
      const strtab = strSec && inBounds(bytes, strSec.offset, strSec.size)
        ? bytes.subarray(strSec.offset, strSec.offset + strSec.size)
        : null;
      if (strtab) {
        const entrySize = dyn.entsize || (bits === 64 ? 16 : 8);
        const count = Math.floor(dyn.size / entrySize);
        for (let n = 0; n < count; n++) {
          const o = dyn.offset + n * entrySize;
          if (!inBounds(bytes, o, entrySize)) break;
          let tag: number;
          let value: number;
          if (bits === 64) {
            tag = readU64(bytes, o, le);
            value = readU64(bytes, o + 8, le);
          } else {
            tag = readU32(bytes, o, le);
            value = readU32(bytes, o + 4, le);
          }
          if (tag === 0) break;
          if (tag === 1) {
            const name = readCString(strtab, value);
            if (name) info.needed.push(name);
          } else if (tag === 14) {
            const name = readCString(strtab, value);
            if (name) info.soname = name;
          }
        }
      }
    }
  } catch (e) {
    info.error = e instanceof Error ? e.message : String(e);
  }

  return info;
}
