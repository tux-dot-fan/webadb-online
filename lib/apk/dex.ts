/**
 * A dependency-free DEX reader + Dalvik bytecode disassembler.
 *
 * It reads the string/type/proto/field/method tables, walks every
 * class_def_item and its class_data_item, and keeps the code item offsets
 * for bytecode. Disassembly happens on demand for the selected class so a
 * 10 MB DEX with thousands of classes does not build one giant string.
 */

export interface DexCodeInfo {
  registersSize: number;
  insSize: number;
  outsSize: number;
  insnsOffset: number;
  insnsSize: number;
}

export interface DexFieldInfo {
  name: string;
  type: string;
  access: string;
}

export interface DexMethodInfo {
  name: string;
  parameters: string[];
  returnType: string;
  access: string;
  code: DexCodeInfo | null;
}

export interface DexClassInfo {
  descriptor: string;
  name: string;
  superName: string | null;
  interfaces: string[];
  access: string;
  sourceFile: string | null;
  dexIndex: number;
  dexName: string;
  fields: DexFieldInfo[];
  methods: DexMethodInfo[];
}

export interface DexMethodRef {
  className: string;
  name: string;
  parameters: string[];
  returnType: string;
}

export interface DexFieldRef {
  className: string;
  name: string;
  type: string;
}

export interface ParsedDex {
  name: string;
  size: number;
  version: string;
  bytes: Uint8Array;
  classes: DexClassInfo[];
  strings: string[];
  types: string[];
  methodRefs: DexMethodRef[];
  fieldRefs: DexFieldRef[];
  warnings: string[];
}

const NO_INDEX = 0xffffffff;

const ACCESS_CLASS: Array<[number, string]> = [
  [0x0001, "public"], [0x0010, "final"], [0x0200, "interface"],
  [0x0400, "abstract"], [0x1000, "synthetic"], [0x2000, "annotation"],
  [0x4000, "enum"], [0x8000, "module"],
];

const ACCESS_METHOD: Array<[number, string]> = [
  [0x0001, "public"], [0x0002, "private"], [0x0004, "protected"],
  [0x0008, "static"], [0x0010, "final"], [0x0020, "synchronized"],
  [0x0040, "bridge"], [0x0080, "varargs"], [0x0100, "native"],
  [0x0400, "abstract"], [0x0800, "strictfp"], [0x1000, "synthetic"],
  [0x10000, "constructor"], [0x20000, "declared-synchronized"],
];

const ACCESS_FIELD: Array<[number, string]> = [
  [0x0001, "public"], [0x0002, "private"], [0x0004, "protected"],
  [0x0008, "static"], [0x0010, "final"], [0x0040, "volatile"],
  [0x0080, "transient"], [0x1000, "synthetic"], [0x4000, "enum"],
];

function accessString(flags: number, table: Array<[number, string]>): string {
  const out: string[] = [];
  for (const [bit, name] of table) if ((flags & bit) !== 0) out.push(name);
  return out.join(" ");
}

const PRIMITIVES: Record<string, string> = {
  V: "void", Z: "boolean", B: "byte", S: "short", C: "char",
  I: "int", J: "long", F: "float", D: "double",
};

/** Convert a DEX type descriptor to the human-readable Java form. */
export function prettyType(descriptor: string | undefined | null): string {
  if (!descriptor) return "?";
  let i = 0;
  let arrays = 0;
  while (descriptor[i] === "[") { arrays++; i++; }
  const base = descriptor.slice(i);
  let out: string;
  if (base.length === 1) out = PRIMITIVES[base] ?? base;
  else if (base.startsWith("L") && base.endsWith(";")) {
    out = base.slice(1, -1).replace(/\//g, ".");
  } else out = base;
  if (arrays > 0) out += "[]".repeat(arrays);
  return out;
}

/** Convert "Lcom/foo/Bar;" to "com.foo.Bar" (kept for readability). */
export function descriptorToClass(descriptor: string): string {
  if (descriptor.startsWith("L") && descriptor.endsWith(";")) {
    return descriptor.slice(1, -1).replace(/\//g, ".");
  }
  return descriptor;
}

function readU16(b: Uint8Array, o: number): number {
  if (o < 0 || o + 2 > b.length) throw new RangeError("DEX read past end");
  return b[o] | (b[o + 1] << 8);
}

function readU32(b: Uint8Array, o: number): number {
  if (o < 0 || o + 4 > b.length) throw new RangeError("DEX read past end");
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
}

function readUleb(b: Uint8Array, o: number): { value: number; next: number } {
  let value = 0;
  let shift = 0;
  let p = o;
  for (let i = 0; i < 5; i++) {
    if (p >= b.length) throw new RangeError("DEX uleb128 past end");
    const byte = b[p++];
    value |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return { value: value >>> 0, next: p };
    shift += 7;
  }
  return { value: value >>> 0, next: p };
}

/** Decode a DEX MUTF-8 string starting at its string_data_off. */
function readMutf8(bytes: Uint8Array, offset: number): string {
  const { next } = readUleb(bytes, offset);
  let p = next;
  let end = p;
  while (end < bytes.length && bytes[end] !== 0) end++;
  let out = "";
  for (let i = p; i < end;) {
    const a = bytes[i++];
    if (a < 0x80) {
      out += String.fromCharCode(a);
    } else if ((a & 0xe0) === 0xc0 && i < end) {
      const b = bytes[i++];
      out += String.fromCharCode(((a & 0x1f) << 6) | (b & 0x3f));
    } else if ((a & 0xf0) === 0xe0 && i + 1 < end) {
      const b = bytes[i++];
      const c = bytes[i++];
      out += String.fromCharCode(((a & 0x0f) << 12) | ((b & 0x3f) << 6) | (c & 0x3f));
    } else {
      out += "\uFFFD";
    }
  }
  return out;
}

interface RawProto {
  parameters: string[];
  returnType: string;
  descriptor: string;
}

interface RawMethodRef extends DexMethodRef {}

function protoSignature(parameters: string[], returnType: string): string {
  return `(${parameters.join(", ")}) -> ${returnType}`;
}

/**
 * Parse a DEX file.
 *
 * Malformed sections are skipped instead of throwing away the whole file:
 * partial reports carry a warning so a truncated/obfuscated DEX still
 * shows the classes that could be read.
 */
export function parseDex(name: string, bytes: Uint8Array, dexIndex = 0): ParsedDex {
  const warnings: string[] = [];
  const result: ParsedDex = {
    name, size: bytes.length, version: "", bytes,
    classes: [], strings: [], types: [], methodRefs: [], fieldRefs: [], warnings,
  };

  if (bytes.length < 0x70 || bytes[0] !== 0x64 || bytes[1] !== 0x65 || bytes[2] !== 0x78) {
    warnings.push(`${name}: not a DEX file (bad magic)`);
    return result;
  }
  result.version = String.fromCharCode(bytes[4], bytes[5], bytes[6]).trim();
  if (readU32(bytes, 0x28) !== 0x12345678) {
    warnings.push(`${name}: unsupported byte order`);
    return result;
  }

  try {
    const stringIdsSize = readU32(bytes, 56);
    const stringIdsOff = readU32(bytes, 60);
    const typeIdsSize = readU32(bytes, 64);
    const typeIdsOff = readU32(bytes, 68);
    const protoIdsSize = readU32(bytes, 72);
    const protoIdsOff = readU32(bytes, 76);
    const fieldIdsSize = readU32(bytes, 80);
    const fieldIdsOff = readU32(bytes, 84);
    const methodIdsSize = readU32(bytes, 88);
    const methodIdsOff = readU32(bytes, 92);
    const classDefsSize = readU32(bytes, 96);
    const classDefsOff = readU32(bytes, 100);

    // ── Strings ──────────────────────────────────────────────────────────
    for (let i = 0; i < stringIdsSize; i++) {
      try {
        result.strings.push(readMutf8(bytes, readU32(bytes, stringIdsOff + i * 4)));
      } catch {
        result.strings.push("");
        if (warnings.length < 8) warnings.push(`${name}: bad string #${i}`);
      }
    }

    // ── Types ────────────────────────────────────────────────────────────
    for (let i = 0; i < typeIdsSize; i++) {
      const s = readU32(bytes, typeIdsOff + i * 4);
      result.types.push(result.strings[s] ?? "");
    }

    // ── Protos ───────────────────────────────────────────────────────────
    const protos: RawProto[] = [];
    for (let i = 0; i < protoIdsSize; i++) {
      const o = protoIdsOff + i * 12;
      const shortyIdx = readU32(bytes, o);
      const returnType = result.types[readU32(bytes, o + 4)] ?? "?";
      const paramsOff = readU32(bytes, o + 8);
      const parameters: string[] = [];
      if (paramsOff !== 0) {
        try {
          const n = readU32(bytes, paramsOff);
          for (let j = 0; j < n; j++) {
            parameters.push(prettyType(result.types[readU16(bytes, paramsOff + 4 + j * 2)]));
          }
        } catch {
          if (warnings.length < 8) warnings.push(`${name}: bad proto params #${i}`);
        }
      }
      void shortyIdx;
      const ret = prettyType(returnType);
      protos.push({
        parameters,
        returnType: ret,
        descriptor: protoSignature(parameters, ret),
      });
    }

    // ── Fields ───────────────────────────────────────────────────────────
    for (let i = 0; i < fieldIdsSize; i++) {
      const o = fieldIdsOff + i * 8;
      const classIdx = readU16(bytes, o);
      const typeIdx = readU16(bytes, o + 2);
      const nameIdx = readU32(bytes, o + 4);
      result.fieldRefs.push({
        className: prettyType(result.types[classIdx]),
        type: prettyType(result.types[typeIdx]),
        name: result.strings[nameIdx] ?? "?",
      });
    }

    // ── Methods ──────────────────────────────────────────────────────────
    for (let i = 0; i < methodIdsSize; i++) {
      const o = methodIdsOff + i * 8;
      const classIdx = readU16(bytes, o);
      const protoIdx = readU16(bytes, o + 2);
      const nameIdx = readU32(bytes, o + 4);
      const proto = protos[protoIdx];
      result.methodRefs.push({
        className: prettyType(result.types[classIdx]),
        name: result.strings[nameIdx] ?? "?",
        parameters: proto?.parameters ?? [],
        returnType: proto?.returnType ?? "?",
      });
    }

    // ── Classes ──────────────────────────────────────────────────────────
    for (let ci = 0; ci < classDefsSize; ci++) {
      const o = classDefsOff + ci * 32;
      if (o + 32 > bytes.length) {
        warnings.push(`${name}: class table truncated at #${ci}`);
        break;
      }
      try {
        const classIdx = readU32(bytes, o);
        const accessFlags = readU32(bytes, o + 4);
        const superIdx = readU32(bytes, o + 8);
        const interfacesOff = readU32(bytes, o + 12);
        const sourceFileIdx = readU32(bytes, o + 16);
        const classDataOff = readU32(bytes, o + 24);
        const descriptor = result.types[classIdx] ?? "";
        if (!descriptor) continue;

        const interfaces: string[] = [];
        if (interfacesOff !== 0) {
          try {
            const n = readU32(bytes, interfacesOff);
            for (let j = 0; j < n; j++) {
              interfaces.push(prettyType(result.types[readU16(bytes, interfacesOff + 4 + j * 2)]));
            }
          } catch {
            // Ignore a malformed interface list; the class is still useful.
          }
        }

        const fields: DexFieldInfo[] = [];
        const methods: DexMethodInfo[] = [];

        if (classDataOff !== 0) {
          try {
            let p = classDataOff;
            const staticFields = readUleb(bytes, p); p = staticFields.next;
            const instanceFields = readUleb(bytes, p); p = instanceFields.next;
            const directMethods = readUleb(bytes, p); p = directMethods.next;
            const virtualMethods = readUleb(bytes, p); p = virtualMethods.next;

            const readFields = (count: number) => {
              let idx = 0;
              for (let j = 0; j < count; j++) {
                const diff = readUleb(bytes, p); p = diff.next;
                const access = readUleb(bytes, p); p = access.next;
                idx += diff.value;
                const ref = result.fieldRefs[idx];
                if (ref) {
                  fields.push({
                    name: ref.name,
                    type: ref.type,
                    access: accessString(access.value, ACCESS_FIELD),
                  });
                }
              }
            };
            const readMethods = (count: number) => {
              let idx = 0;
              for (let j = 0; j < count; j++) {
                const diff = readUleb(bytes, p); p = diff.next;
                const access = readUleb(bytes, p); p = access.next;
                const codeOff = readUleb(bytes, p); p = codeOff.next;
                idx += diff.value;
                const ref = result.methodRefs[idx];
                if (!ref) continue;
                let code: DexCodeInfo | null = null;
                if (codeOff.value !== 0) {
                  try {
                    const co = codeOff.value;
                    if (co + 16 <= bytes.length) {
                      const insnsSize = readU32(bytes, co + 12);
                      const insnsOffset = co + 16;
                      if (insnsOffset + insnsSize * 2 <= bytes.length) {
                        code = {
                          registersSize: readU16(bytes, co),
                          insSize: readU16(bytes, co + 2),
                          outsSize: readU16(bytes, co + 4),
                          insnsOffset,
                          insnsSize,
                        };
                      } else {
                        if (warnings.length < 8) warnings.push(`${name}: code past end in ${descriptor}`);
                      }
                    }
                  } catch {
                    if (warnings.length < 8) warnings.push(`${name}: bad code item in ${descriptor}`);
                  }
                }
                methods.push({
                  name: ref.name,
                  parameters: ref.parameters,
                  returnType: ref.returnType,
                  access: accessString(access.value, ACCESS_METHOD),
                  code,
                });
              }
            };

            readFields(staticFields.value);
            readFields(instanceFields.value);
            readMethods(directMethods.value);
            readMethods(virtualMethods.value);
          } catch {
            if (warnings.length < 8) warnings.push(`${name}: bad class_data in ${descriptor}`);
          }
        }

        result.classes.push({
          descriptor,
          name: descriptorToClass(descriptor),
          superName: superIdx === NO_INDEX ? null : prettyType(result.types[superIdx]),
          interfaces,
          access: accessString(accessFlags, ACCESS_CLASS),
          sourceFile: sourceFileIdx === NO_INDEX ? null : (result.strings[sourceFileIdx] ?? null),
          dexIndex,
          dexName: name,
          fields,
          methods,
        });
      } catch (e) {
        if (warnings.length < 8) {
          warnings.push(`${name}: bad class #${ci}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }
  } catch (e) {
    warnings.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
  }

  return result;
}

// ── Dalvik instruction table ───────────────────────────────────────────────

type RefKind = "string" | "type" | "field" | "method" | "proto" | "raw";

interface OpInfo {
  name: string;
  format: string;
  ref?: RefKind;
}

const UNITS: Record<string, number> = {
  "10x": 1, "12x": 1, "11n": 1, "11x": 1, "10t": 1,
  "20t": 2, "22x": 2, "21t": 2, "21s": 2, "21h": 2, "21c": 2,
  "23x": 2, "22b": 2, "22t": 2, "22s": 2, "22c": 2,
  "30t": 3, "32x": 3, "31i": 3, "31t": 3, "31c": 3, "35c": 3, "3rc": 3,
  "45cc": 4, "4rcc": 4, "51l": 5,
};

function buildOpTable(): OpInfo[] {
  const t: OpInfo[] = Array.from({ length: 256 }, () => ({ name: "unused", format: "10x" }));
  const set = (op: number, name: string, format: string, ref?: RefKind) => {
    t[op] = { name, format, ref };
  };
  const simple: Array<[number, string, string, RefKind?]> = [
    [0x00, "nop", "10x"],
    [0x01, "move", "12x"], [0x02, "move/from16", "22x"], [0x03, "move/16", "32x"],
    [0x04, "move-wide", "12x"], [0x05, "move-wide/from16", "22x"], [0x06, "move-wide/16", "32x"],
    [0x07, "move-object", "12x"], [0x08, "move-object/from16", "22x"], [0x09, "move-object/16", "32x"],
    [0x0a, "move-result", "11x"], [0x0b, "move-result-wide", "11x"],
    [0x0c, "move-result-object", "11x"], [0x0d, "move-exception", "11x"],
    [0x0e, "return-void", "10x"], [0x0f, "return", "11x"],
    [0x10, "return-wide", "11x"], [0x11, "return-object", "11x"],
    [0x12, "const/4", "11n"], [0x13, "const/16", "21s"], [0x14, "const", "31i"],
    [0x15, "const/high16", "21h"], [0x16, "const-wide/16", "21s"],
    [0x17, "const-wide/32", "31i"], [0x18, "const-wide", "51l"],
    [0x19, "const-wide/high16", "21h"],
    [0x1a, "const-string", "21c", "string"],
    [0x1b, "const-string/jumbo", "31c", "string"],
    [0x1c, "const-class", "21c", "type"],
    [0x1d, "monitor-enter", "11x"], [0x1e, "monitor-exit", "11x"],
    [0x1f, "check-cast", "21c", "type"],
    [0x20, "instance-of", "22c", "type"],
    [0x21, "array-length", "12x"],
    [0x22, "new-instance", "21c", "type"],
    [0x23, "new-array", "22c", "type"],
    [0x24, "filled-new-array", "35c", "type"],
    [0x25, "filled-new-array/range", "3rc", "type"],
    [0x26, "fill-array-data", "31t"],
    [0x27, "throw", "11x"],
    [0x28, "goto", "10t"], [0x29, "goto/16", "20t"], [0x2a, "goto/32", "30t"],
    [0x2b, "packed-switch", "31t"], [0x2c, "sparse-switch", "31t"],
    [0x2d, "cmpl-float", "23x"], [0x2e, "cmpg-float", "23x"],
    [0x2f, "cmpl-double", "23x"], [0x30, "cmpg-double", "23x"],
    [0x31, "cmp-long", "23x"],
    [0x32, "if-eq", "22t"], [0x33, "if-ne", "22t"], [0x34, "if-lt", "22t"],
    [0x35, "if-ge", "22t"], [0x36, "if-gt", "22t"], [0x37, "if-le", "22t"],
    [0x38, "if-eqz", "21t"], [0x39, "if-nez", "21t"], [0x3a, "if-ltz", "21t"],
    [0x3b, "if-gez", "21t"], [0x3c, "if-gtz", "21t"], [0x3d, "if-lez", "21t"],
    [0x6e, "invoke-virtual", "35c", "method"], [0x6f, "invoke-super", "35c", "method"],
    [0x70, "invoke-direct", "35c", "method"], [0x71, "invoke-static", "35c", "method"],
    [0x72, "invoke-interface", "35c", "method"],
    [0x74, "invoke-virtual/range", "3rc", "method"],
    [0x75, "invoke-super/range", "3rc", "method"],
    [0x76, "invoke-direct/range", "3rc", "method"],
    [0x77, "invoke-static/range", "3rc", "method"],
    [0x78, "invoke-interface/range", "3rc", "method"],
    [0xfa, "invoke-polymorphic", "45cc", "method"],
    [0xfb, "invoke-polymorphic/range", "4rcc", "method"],
    [0xfc, "invoke-custom", "35c", "raw"],
    [0xfd, "invoke-custom/range", "3rc", "raw"],
    [0xfe, "const-method-handle", "21c", "raw"],
    [0xff, "const-method-type", "21c", "proto"],
  ];
  for (const [op, name, format, ref] of simple) set(op, name, format, ref);

  const arrayOps = [
    "aget", "aget-wide", "aget-object", "aget-boolean", "aget-byte", "aget-char", "aget-short",
    "aput", "aput-wide", "aput-object", "aput-boolean", "aput-byte", "aput-char", "aput-short",
  ];
  arrayOps.forEach((n, i) => set(0x44 + i, n, "23x"));

  const igetOps = [
    "iget", "iget-wide", "iget-object", "iget-boolean", "iget-byte", "iget-char", "iget-short",
    "iput", "iput-wide", "iput-object", "iput-boolean", "iput-byte", "iput-char", "iput-short",
  ];
  igetOps.forEach((n, i) => set(0x52 + i, n, "22c", "field"));

  const sgetOps = [
    "sget", "sget-wide", "sget-object", "sget-boolean", "sget-byte", "sget-char", "sget-short",
    "sput", "sput-wide", "sput-object", "sput-boolean", "sput-byte", "sput-char", "sput-short",
  ];
  sgetOps.forEach((n, i) => set(0x60 + i, n, "21c", "field"));

  const arithmetic = [
    "add-int", "sub-int", "mul-int", "div-int", "rem-int", "and-int", "or-int", "xor-int",
    "shl-int", "shr-int", "ushr-int",
    "add-long", "sub-long", "mul-long", "div-long", "rem-long", "and-long", "or-long", "xor-long",
    "shl-long", "shr-long", "ushr-long",
    "add-float", "sub-float", "mul-float", "div-float", "rem-float",
    "add-double", "sub-double", "mul-double", "div-double", "rem-double",
  ];
  arithmetic.forEach((n, i) => {
    set(0x90 + i, n, "23x");
    set(0xb0 + i, `${n}/2addr`, "12x");
  });

  const lit16 = [
    "add-int/lit16", "rsub-int", "mul-int/lit16", "div-int/lit16",
    "rem-int/lit16", "and-int/lit16", "or-int/lit16", "xor-int/lit16",
  ];
  lit16.forEach((n, i) => set(0xd0 + i, n, "22s"));
  const lit8 = [
    "add-int/lit8", "rsub-int/lit8", "mul-int/lit8", "div-int/lit8", "rem-int/lit8",
    "and-int/lit8", "or-int/lit8", "xor-int/lit8", "shl-int/lit8", "shr-int/lit8",
    "ushr-int/lit8",
  ];
  lit8.forEach((n, i) => set(0xd8 + i, n, "22b"));

  return t;
}

const OP_TABLE = buildOpTable();

function s8(n: number): number { return (n & 0x80) !== 0 ? n - 0x100 : n; }
function s16(n: number): number { return (n & 0x8000) !== 0 ? n - 0x10000 : n; }
function s32(n: number): number { return n | 0; }
function hex(n: number, width = 4): string {
  return (n >>> 0).toString(16).padStart(width, "0");
}

interface InsnReader {
  units: Uint16Array;
  at: number;
}

function u16At(r: InsnReader, offset: number): number {
  return r.units[r.at + offset] ?? 0;
}

function rawRef(dex: ParsedDex, kind: RefKind | undefined, index: number, format: string): string {
  if (kind === "string") return JSON.stringify(dex.strings[index] ?? `<string@${index}>`);
  if (kind === "type") return prettyType(dex.types[index]);
  if (kind === "field") {
    const f = dex.fieldRefs[index];
    return f ? `${f.className}.${f.name}: ${f.type}` : `<field@${index}>`;
  }
  if (kind === "method") {
    const m = dex.methodRefs[index];
    return m
      ? `${m.className}.${m.name}${protoSignature(m.parameters, m.returnType)}`
      : `<method@${index}>`;
  }
  if (kind === "proto") {
    // const-method-type references the proto_ids table; resolve via shorty-less
    // fallback is not kept on ParsedDex, so show the raw index when unavailable.
    return `<proto@${index}>`;
  }
  if (format === "45cc" || format === "4rcc") return `<@${index}>`;
  return `<@${index}>`;
}

/**
 * Disassemble one method's code item into `pc: mnemonic operands` lines.
 * Register/method/field/string references are resolved through the DEX
 * tables so the result is readable without a separate dexdump step.
 */
export function disassembleMethod(dex: ParsedDex, method: DexMethodInfo): string[] {
  if (!method.code || method.code.insnsSize === 0) return [];
  const { insnsOffset, insnsSize } = method.code;
  const bytes = dex.bytes;
  const units = new Uint16Array(insnsSize);
  for (let i = 0; i < insnsSize; i++) {
    const o = insnsOffset + i * 2;
    units[i] = bytes[o] | (bytes[o + 1] << 8);
  }

  const lines: string[] = [];
  let pc = 0;
  const r: InsnReader = { units, at: 0 };
  while (pc < units.length) {
    r.at = pc;
    const unit = units[pc];
    const op = unit & 0xff;
    const high = unit >> 8;

    // Pseudo-instructions used as branch payloads (ident in high byte).
    if (op === 0 && high !== 0) {
      if (high === 0x01) { // packed-switch-payload
        const size = units[pc + 1] ?? 0;
        lines.push(`${hex(pc)}: .packed-switch-payload entries=${size}`);
        pc += 4 + size * 2;
        continue;
      }
      if (high === 0x02) { // sparse-switch-payload
        const size = units[pc + 1] ?? 0;
        lines.push(`${hex(pc)}: .sparse-switch-payload entries=${size}`);
        pc += 2 + size * 4;
        continue;
      }
      if (high === 0x03) { // fill-array-data-payload
        const width = units[pc + 1] ?? 1;
        const size = (units[pc + 2] ?? 0) | ((units[pc + 3] ?? 0) << 16);
        const dataBytes = width * size;
        lines.push(`${hex(pc)}: .array-data width=${width} bytes=${dataBytes}`);
        pc += 4 + Math.ceil(dataBytes / 2);
        continue;
      }
    }

    const info = OP_TABLE[op];
    const len = UNITS[info.format] ?? 1;
    const A = high & 0x0f;
    const B = (high >> 4) & 0x0f;
    const AA = high;
    const u1 = u16At(r, 1);
    const u2 = u16At(r, 2);
    const u3 = u16At(r, 3);
    const u4 = u16At(r, 4);
    const lit32 = (u1 | (u2 << 16)) >>> 0;
    let operand = "";

    switch (info.format) {
      case "10x":
        operand = "";
        break;
      case "12x":
        operand = `v${A}, v${B}`;
        break;
      case "11n":
        operand = `v${A}, #${s8(B)}`;
        break;
      case "11x":
        operand = `v${AA}`;
        break;
      case "10t": {
        const off = s8(AA);
        operand = `+${off} (-> ${hex(pc + off)})`;
        break;
      }
      case "20t": {
        const off = s16(u1);
        operand = `+${off} (-> ${hex(pc + off)})`;
        break;
      }
      case "22x":
        operand = `v${AA}, v${u1}`;
        break;
      case "21t": {
        const off = s16(u1);
        operand = `v${AA}, +${off} (-> ${hex(pc + off)})`;
        break;
      }
      case "21s":
        operand = `v${AA}, #${s16(u1)}`;
        break;
      case "21h": {
        const isWide = info.name.includes("wide");
        operand = isWide
          ? `v${AA}, #0x${hex(u1, 4)}000000000000`
          : `v${AA}, #0x${hex(u1, 4)}0000`;
        break;
      }
      case "21c":
        operand = `v${AA}, ${rawRef(dex, info.ref, u1, info.format)}`;
        break;
      case "23x":
        operand = `v${AA}, v${u1 & 0xff}, v${(u1 >> 8) & 0xff}`;
        break;
      case "22b":
        operand = `v${AA}, v${u1 & 0xff}, #${s8((u1 >> 8) & 0xff)}`;
        break;
      case "22t": {
        const off = s16(u1);
        operand = `v${A}, v${B}, +${off} (-> ${hex(pc + off)})`;
        break;
      }
      case "22s":
        operand = `v${A}, v${B}, #${s16(u1)}`;
        break;
      case "22c":
        operand = `v${A}, v${B}, ${rawRef(dex, info.ref, u1, info.format)}`;
        break;
      case "30t": {
        const off = s32(lit32);
        operand = `+${off} (-> ${hex(pc + off)})`;
        break;
      }
      case "32x":
        operand = `v${u1}, v${u2}`;
        break;
      case "31i":
        operand = `v${AA}, #${s32(lit32)}`;
        break;
      case "31t": {
        const off = s32(lit32);
        operand = `v${AA}, +${off} (-> ${hex(pc + off)})`;
        break;
      }
      case "31c":
        operand = `v${AA}, ${rawRef(dex, info.ref, lit32, info.format)}`;
        break;
      case "35c": {
        // 35c: A|G|op — A (count) is the high nibble of unit0 (our B),
        // G (fifth argument) is the low nibble (our A); index in unit1,
        // C/D/E/F in unit2.
        const count = B;
        const regs = [u2 & 0xf, (u2 >> 4) & 0xf, (u2 >> 8) & 0xf, (u2 >> 12) & 0xf, A];
        operand = `{${regs.slice(0, count).map((v) => `v${v}`).join(", ")}}, ${rawRef(dex, info.ref, u1, info.format)}`;
        break;
      }
      case "3rc": {
        const count = AA;
        const first = u2;
        operand = count === 0
          ? `{}, ${rawRef(dex, info.ref, u1, info.format)}`
          : `{v${first}..v${first + count - 1}}, ${rawRef(dex, info.ref, u1, info.format)}`;
        break;
      }
      case "45cc": {
        // 45cc: A|G|op, method@BBBB in unit1, args CDEF in unit2, proto in unit3.
        const count = B;
        const regs = [u2 & 0xf, (u2 >> 4) & 0xf, (u2 >> 8) & 0xf, (u2 >> 12) & 0xf, A];
        operand = `{${regs.slice(0, count).map((v) => `v${v}`).join(", ")}}, ${rawRef(dex, info.ref, u1, info.format)}, proto@${u3}`;
        break;
      }
      case "4rcc": {
        const first = u2;
        operand = `{v${first}..v${first + AA - 1}}, ${rawRef(dex, info.ref, u1, info.format)}, proto@${u3}`;
        break;
      }
      case "51l": {
        const lo = (u1 | (u2 << 16)) >>> 0;
        const hi = (u3 | (u4 << 16)) >>> 0;
        const big = (BigInt(hi) << 32n) | BigInt(lo);
        const signed = big & (1n << 63n) ? big - (1n << 64n) : big;
        operand = `v${AA}, #${signed} (0x${big.toString(16)})`;
        break;
      }
      default:
        operand = `@${pc}`;
    }

    lines.push(`${hex(pc)}: ${info.name}${operand ? " " + operand : ""}`);
    pc += len;
  }
  return lines;
}

/** Complete, self-contained text representation of a class. */
export function classBytecodeText(dex: ParsedDex, cls: DexClassInfo): string {
  const lines: string[] = [];
  lines.push(`// ${cls.name}`);
  lines.push(`// descriptor: ${cls.descriptor}`);
  lines.push(`// source: ${cls.sourceFile ?? "(unknown)"}   dex: ${cls.dexName}`);
  if (cls.superName) lines.push(`// extends ${cls.superName}`);
  if (cls.interfaces.length > 0) lines.push(`// implements ${cls.interfaces.join(", ")}`);
  lines.push("");
  lines.push(`${cls.access ? cls.access + " " : ""}class ${cls.name} {`);
  for (const f of cls.fields) {
    lines.push(`  // field ${f.access ? f.access + " " : ""}${f.type} ${f.name}`);
  }
  for (const m of cls.methods) {
    lines.push("");
    lines.push(`  // ${m.access ? m.access + " " : ""}${m.returnType} ${m.name}(${m.parameters.join(", ")})`);
    if (!m.code) {
      lines.push("  // (no bytecode)");
      continue;
    }
    const asm = disassembleMethod(dex, m);
    for (const line of asm) lines.push(`  ${line}`);
  }
  lines.push("}");
  return lines.join("\n");
}

export { UNITS as DEX_INSTRUCTION_UNITS };
