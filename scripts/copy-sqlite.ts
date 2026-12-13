/**
 * Copies the SQLite WebAssembly engine into `public/sqlite/`.
 *
 * Why a separate step
 * -------------------
 * `sql.js` is SQLite compiled to WebAssembly: a 690 KB `.wasm` plus a
 * 62 KB glue script. A static export has no server to stream a module
 * from, and neither file belongs inside the JavaScript bundle — the
 * bundle would have to carry the binary as base64 and every visitor
 * would pay for it.
 *
 * So the files are copied into `public/`, which Next.js copies verbatim
 * into the export, and the page loads them on demand: a visitor who
 * never opens a WeChat database never fetches either file.
 *
 * Run: tsx scripts/copy-sqlite.ts
 */
import { copyFileSync, existsSync, mkdirSync } from "fs";
import { dirname, join } from "path";

const source = join(process.cwd(), "node_modules", "sql.js", "dist");
const target = join(process.cwd(), "public", "sqlite");

const files = ["sql-wasm.js", "sql-wasm.wasm"];

if (!existsSync(source)) {
  console.error(
    `sql.js is not installed (${source} is missing). Run "npm install" first.`,
  );
  process.exit(1);
}

mkdirSync(target, { recursive: true });
for (const file of files) {
  const from = join(source, file);
  if (!existsSync(from)) {
    console.error(`Missing ${from} — the sql.js package looks incomplete.`);
    process.exit(1);
  }
  copyFileSync(from, join(target, file));
  console.log(`Copied ${file} -> public/sqlite/${file}`);
}
