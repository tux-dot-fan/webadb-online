// The tools section's invariants.
//
// Four things can silently break the tools section, and a green build
// does not catch any of them:
//
//  1. A catalogue entry with no note (or a note with no entry) in one
//     locale — the page would render an empty cell in that language.
//  2. A message catalogue that drifts between locales — a missing
//     string compiles, but the page ships an English sentence in the
//     middle of a Japanese one.
//  3. A tool path that the build does not produce — the sitemap would
//     advertise a 404.
//  4. The tools section's locale list drifting from the main site's,
//     which would leave the language switcher offering a language the
//     tools section cannot render.
//
// Run: npx tsx lib/tools.test.ts

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { CATALOG, CATALOG_BY_ID, TIER_ORDER } from "./tools/catalog";
import { NOTES, noteFor } from "./tools/notes";
import { TOOL_MESSAGES, interpolate, messagesFor } from "./tools/messages";
import {
  TOOL_LOCALES,
  TOOL_PATHS,
  TOOLS,
  localizedIndexPath,
  localizedToolPath,
  toolPathsForLocale,
} from "./tools/registry";
import { LOCALES } from "./i18n/locales";

const root = join(__dirname, "..");

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

console.log("tools locale registry");

ok(
  TOOL_LOCALES.length === LOCALES.length,
  `the tools section lists every locale (${TOOL_LOCALES.length} vs ${LOCALES.length})`,
);
for (const locale of LOCALES) {
  ok(
    (TOOL_LOCALES as readonly string[]).includes(locale.id),
    `${locale.id} is available in the tools section`,
  );
}

console.log("tools message catalogue");

for (const locale of LOCALES) {
  const messages = messagesFor(locale.id);
  ok(!!messages, `${locale.id} has a message catalogue`);
  ok(
    messages.uninstall.faq.items.length > 0,
    `${locale.id} has FAQ entries`,
  );
  ok(
    messages.uninstall.tiers.items.length === TIER_ORDER.length,
    `${locale.id} has one tier card per tier (${messages.uninstall.tiers.items.length} vs ${TIER_ORDER.length})`,
  );
  ok(
    messages.uninstall.operations.rows.length > 0,
    `${locale.id} documents the removal operations`,
  );
}

/**
 * The **shape** of a message catalogue: every leaf's path, not its
 * text.
 *
 * The text differs by definition — that is what a translation is — so
 * comparing the strings themselves would fail for every locale. What
 * must match is the structure: the same keys, the same array lengths,
 * the same nesting. A missing entry there is a string that renders as
 * `undefined` (or falls back to English at runtime), which is exactly
 * the half-translated UI this test exists to prevent.
 */
function leafPaths(value: unknown, path = "", out: string[] = []): string[] {
  if (typeof value === "string" || typeof value === "number") {
    out.push(path);
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => leafPaths(item, `${path}[${i}]`, out));
  } else if (value && typeof value === "object") {
    for (const key of Object.keys(value)) {
      leafPaths((value as Record<string, unknown>)[key], `${path}.${key}`, out);
    }
  }
  return out;
}

const englishPaths = new Set(leafPaths(TOOL_MESSAGES.en));
for (const locale of LOCALES) {
  if (locale.id === "en") continue;
  const paths = leafPaths(TOOL_MESSAGES[locale.id]);
  const missing = [...englishPaths].filter((p) => !paths.includes(p));
  ok(
    missing.length === 0,
    `${locale.id} covers every message${
      missing.length ? ` (missing ${missing.length}: ${missing.slice(0, 2).join(", ")})` : ""
    }`,
  );
  // A locale that carries MORE entries than the source is a copy-paste
  // leftover from a removed string.
  const extra = paths.filter((p) => !englishPaths.has(p));
  ok(
    extra.length === 0,
    `${locale.id} has no extra message${
      extra.length ? ` (extra ${extra.length}: ${extra.slice(0, 2).join(", ")})` : ""
    }`,
  );
  // And none of them may be empty — an empty string renders as a blank
  // label.
  const blanks = leafPaths(TOOL_MESSAGES[locale.id]).filter((p) => {
    let node: unknown = TOOL_MESSAGES[locale.id];
    for (const part of p.split(".")) {
      const m = /^([^\[]+)(?:\[(\d+)\])?$/.exec(part);
      if (!m) return false;
      node = (node as Record<string, unknown>)[m[1]];
      if (m[2] !== undefined) node = (node as unknown[])[Number(m[2])];
    }
    return typeof node === "string" && !node.trim();
  });
  ok(blanks.length === 0, `${locale.id} has no empty message`);
}

console.log("tools catalogue notes");

for (const locale of LOCALES) {
  const notes = NOTES[locale.id];
  ok(!!notes, `${locale.id} has a note table`);

  const missing = CATALOG.filter((entry) => !notes[entry.id]);
  ok(
    missing.length === 0,
    `${locale.id} has a note for every catalogue entry${
      missing.length ? ` (missing ${missing.length}: ${missing.slice(0, 2).map((e) => e.id).join(", ")})` : ""
    }`,
  );

  const orphans = Object.keys(notes).filter((id) => !CATALOG_BY_ID.has(id));
  ok(
    orphans.length === 0,
    `${locale.id} has no note without a catalogue entry${
      orphans.length ? ` (orphans: ${orphans.slice(0, 2).join(", ")})` : ""
    }`,
  );

  const blank = Object.keys(notes).filter((id) => !notes[id].trim());
  ok(blank.length === 0, `${locale.id} has no empty note`);

  ok(
    noteFor(locale.id, CATALOG[0].id) === notes[CATALOG[0].id],
    `${locale.id} resolves a note through noteFor()`,
  );
}

console.log("tools registry");

for (const tool of TOOLS) {
  ok(tool.path.startsWith("/tools/"), `${tool.id} lives under /tools/`);
  ok(tool.path.endsWith("/"), `${tool.id} has a trailing slash`);
}

ok(
  localizedToolPath(TOOLS[0].path, "en") === TOOLS[0].path,
  "the English tool path is unchanged",
);
ok(
  localizedToolPath(TOOLS[0].path, "ja") === "/tools/ja/uninstall-preinstalled-apps/",
  "a localized tool path inserts the locale after /tools/",
);
ok(localizedIndexPath("zh-CN") === "/tools/zh-CN/", "the localized index path is correct");

const allPaths = TOOL_LOCALES.flatMap((locale) => toolPathsForLocale(locale));
ok(
  new Set(allPaths).size === allPaths.length,
  "no two tool paths collide",
);
ok(
  TOOL_PATHS.length === allPaths.length,
  "TOOL_PATHS lists every locale's paths",
);

console.log("tools sitemap entries");

const sitemap = readFileSync(join(root, "public", "sitemap.xml"), "utf8");
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
for (const path of TOOL_PATHS) {
  ok(
    sitemapUrls.includes(`https://webadb.online${path}`),
    `${path} is in the sitemap`,
  );
}

console.log("tools messages interpolate");

ok(
  interpolate("{count} selected", { count: 3 }) === "3 selected",
  "a placeholder is filled in",
);
ok(
  interpolate("{count} selected", {}) === "{count} selected",
  "a missing placeholder is left alone",
);

console.log("built tools pages");

// The built tree is a build artefact and is gitignored, so a fresh
// checkout has none — skip rather than fail.
const outDir = join(root, "out", "tools");
if (!existsSync(outDir)) {
  console.log("  skip the built pages (not built)");
} else {
  for (const path of TOOL_PATHS) {
    const file = join(root, "out", path, "index.html");
    ok(existsSync(file), `${path} was built`);
  }
  for (const locale of TOOL_LOCALES) {
    const file = join(outDir, locale, "index.html");
    if (!existsSync(file)) continue;
    const html = readFileSync(file, "utf8");
    ok(
      html.includes(`<html lang="${locale}"`),
      `the ${locale} page declares its language in the served HTML`,
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} tools check(s) failed`);
  process.exit(1);
}
console.log("\nall tools checks passed");
