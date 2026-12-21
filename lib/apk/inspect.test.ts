// The APK inspector: real DEX + real ELF files when they are available.
// Run: npx tsx lib/apk/inspect.test.ts
import { existsSync, readFileSync } from "node:fs";

import { parseDex, disassembleMethod } from "./dex";
import { inspectApk, classBytecodeFor, findDexForClass } from "./inspect";
import { parseElf } from "./elf";

let failures = 0;
function ok(cond: boolean, name: string, detail = "") {
  if (cond) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

const sample = "lib/tools/fixtures/sample.apk";
if (existsSync(sample)) {
  console.log("a real APK");
  const bytes = new Uint8Array(readFileSync(sample));
  const inspection = inspectApk(bytes);
  ok(inspection.dexFiles.length >= 1, "DEX files are found", String(inspection.dexFiles.length));
  ok(inspection.classCount > 1000, "classes are parsed", String(inspection.classCount));
  ok(inspection.methodCount > 1000, "methods are parsed", String(inspection.methodCount));
  ok(inspection.warnings.length === 0, "a normal APK has no parser warnings", inspection.warnings.join("; "));

  const cls = inspection.classes.find((c) => c.methods.some((m) => m.code));
  ok(!!cls, "a class with code is found");
  if (cls) {
    const dex = findDexForClass(inspection, cls);
    ok(!!dex, "the class points back at its DEX file");
    const method = cls.methods.find((m) => m.code);
    if (dex && method) {
      const lines = disassembleMethod(dex, method);
      ok(lines.length > 0, "bytecode is disassembled", method.name);
      ok(/^[0-9a-f]{4}: \S+/.test(lines[0]), "a disassembly line has a pc and mnemonic", lines[0]);
    }
    const text = classBytecodeFor(inspection, cls);
    ok(text.includes(cls.name), "class download text names the class");
    ok(text.includes("\n"), "class download text is multi-line");
  }

  const dex = inspection.dexFiles[0];
  const tiny = parseDex("bad.dex", new Uint8Array([1, 2, 3]));
  ok(tiny.classes.length === 0 && tiny.warnings.length > 0, "a bad DEX is rejected with a warning");
} else {
  console.log("  no APK fixture — DEX/APK checks skipped");
}

const elfCandidates = [
  "/lib/x86_64-linux-gnu/liba52-0.7.4.so",
  "/usr/lib/brltty/libbrlttybxw.so",
  "/usr/lib/x86_64-linux-gnu/libz.so.1",
];
const elfPath = elfCandidates.find((p) => existsSync(p));
if (elfPath) {
  console.log("a real shared object");
  const elf = parseElf(new Uint8Array(readFileSync(elfPath)));
  ok(elf.isElf, "ELF magic is recognised");
  ok(elf.bits === 32 || elf.bits === 64, "ELF class is read", String(elf.bits));
  ok(elf.arch.length > 0, "ELF architecture is read", elf.arch);
  ok(elf.sections.length > 4, "section headers are read", String(elf.sections.length));
  ok(elf.symbolTables.length > 0, "a symbol table is read", elf.symbolTables.map((t) => t.name).join(","));
  ok((elf.soname ?? "").length > 0, "SONAME is read", elf.soname ?? "");
  const firstTable = elf.symbolTables[0];
  ok(!!firstTable?.symbols[0]?.name, "symbol names are resolved");
} else {
  console.log("  no host .so fixture — ELF checks skipped");
}

const notElf = parseElf(new Uint8Array([0, 1, 2, 3]));
ok(!notElf.isElf && !!notElf.error, "non-ELF bytes are rejected");

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
if (failures) process.exit(1);
