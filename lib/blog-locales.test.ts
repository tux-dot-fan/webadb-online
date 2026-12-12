// The blog's locale registry must not drift from the main site's.
//
// The blog (Hexo, under /blog/) and the app (Next.js, at /) are one
// deploy, one origin — and they share the "webadb.online:locale"
// storage key, so a user who picks Chinese on one side gets Chinese on
// the other. That only works if both sides agree on which locales
// exist and what they are called.
//
// The blog keeps its own copy of the registry in blog/locales/locales.json
// because Hexo's build cannot import TypeScript. This test is the
// contract that keeps the copy honest.
//
// It also checks the dictionaries themselves: every locale must cover
// every key, and every `data-i18n` marker in the theme templates must
// resolve to a key — otherwise the browser silently falls back to the
// raw English key and the UI shows "categories" instead of "分类".
//
// Run: npx tsx lib/blog-locales.test.ts

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { load } from "js-yaml";

import { LOCALES } from "./i18n/locales";

const root = join(__dirname, "..");
const blogDir = join(root, "blog");
const themeDir = join(blogDir, "themes", "landscape");

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

interface RegistryEntry {
  id: string;
  label: string;
  native: string;
}

console.log("blog locale registry");

const registry = JSON.parse(
  readFileSync(join(blogDir, "locales", "locales.json"), "utf8"),
) as RegistryEntry[];

ok(
  registry.length === LOCALES.length,
  `the blog registry lists every locale (${registry.length} vs ${LOCALES.length})`,
);

for (const locale of LOCALES) {
  const entry = registry.find((r) => r.id === locale.id);
  ok(!!entry, `the blog registry lists ${locale.id}`);
  if (!entry) continue;
  ok(entry.label === locale.label, `${locale.id} has the same label`);
  ok(entry.native === locale.native, `${locale.id} has the same native name`);
}

console.log("blog locale dictionaries");

/** The theme's own language file, e.g. themes/landscape/languages/zh-CN.yml. */
function themeDict(locale: string): Record<string, string> {
  const file = join(themeDir, "languages", `${locale}.yml`);
  if (!existsSync(file)) return {};
  return (load(readFileSync(file, "utf8")) ?? {}) as Record<string, string>;
}

/** The blog's own file, e.g. blog/locales/zh-CN.yml. */
function blogDict(locale: string): Record<string, string> {
  const file = join(blogDir, "locales", `${locale}.yml`);
  if (!existsSync(file)) return {};
  return (load(readFileSync(file, "utf8")) ?? {}) as Record<string, string>;
}

function merged(locale: string): Record<string, string> {
  return { ...themeDict(locale), ...blogDict(locale) };
}

const english = merged("en");
ok(Object.keys(english).length > 0, "the English dictionary is not empty");

for (const locale of LOCALES) {
  if (locale.id === "en") continue;
  ok(
    existsSync(join(themeDir, "languages", `${locale.id}.yml`)),
    `the theme has a language file for ${locale.id}`,
  );
  ok(
    existsSync(join(blogDir, "locales", `${locale.id}.yml`)),
    `the blog has a locale file for ${locale.id}`,
  );

  const table = merged(locale.id);
  const missing = Object.keys(english).filter((k) => !(k in table));
  ok(
    missing.length === 0,
    `${locale.id} covers every key${
      missing.length ? ` (missing ${missing.length}: ${missing.slice(0, 3).join(", ")})` : ""
    }`,
  );

  const stale = Object.keys(table).filter((k) => !(k in english));
  ok(
    stale.length === 0,
    `${locale.id} has no stale keys${
      stale.length ? ` (stale ${stale.length}: ${stale.slice(0, 3).join(", ")})` : ""
    }`,
  );

  // A translation must not be empty — that renders as a blank label.
  const blank = Object.keys(table).filter((k) => !String(table[k]).trim());
  ok(blank.length === 0, `${locale.id} has no empty translations`);
}

console.log("blog translation markers");

/**
 * Every `data-i18n="…"` / `data-i18n-<attr>="…"` marker in the theme
 * templates must name a key that exists in the dictionary. The marker
 * is a literal in the template, so a typo would only show up at
 * runtime as an untranslated label.
 */
function collectMarkers(): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const entry of require("node:fs").readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (entry.name.endsWith(".ejs")) {
        const text = readFileSync(path, "utf8");
        // Only these attributes carry a dictionary key. The others are
        // structural markers the script understands on its own:
        // data-i18n-date="short" selects a date format, and
        // data-i18n-archives marks the sidebar list.
        for (const m of text.matchAll(
          /data-i18n(?:-title|-placeholder|-aria-label)?="([^"]*)"/g,
        )) {
          // Dynamic markers (<%= i %>) are filled in at render time.
          if (m[1].includes("<%")) continue;
          found.push(m[1]);
        }
      }
    }
  };
  walk(join(themeDir, "layout"));
  return found;
}

const markers = [...new Set(collectMarkers())];
ok(markers.length > 0, `the theme carries translation markers (${markers.length})`);

for (const marker of markers) {
  ok(marker in english, `the marker "${marker}" resolves to a key`);
  for (const locale of LOCALES) {
    if (locale.id === "en") continue;
    const table = merged(locale.id);
    ok(marker in table, `the marker "${marker}" is translated in ${locale.id}`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} blog locale check(s) failed`);
  process.exit(1);
}
console.log("\nall blog locale checks passed");
