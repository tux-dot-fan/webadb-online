// Internationalisation invariants.
//
// Two things can silently break a static export:
//
//  1. A `t("…")` call site that is not in the catalogue. The English
//     fallback still renders the key, so the UI *looks* fine, but the
//     translated locales silently drop that string — half-translated UI.
//  2. A key in the catalogue that no longer exists in the source. The
//     translation file then carries dead weight that nobody notices.
//
// Both are checked here against the *current* source tree, using the
// same collector that generates `lib/i18n/messages/en.ts`, so the test
// fails the build when a string is added, renamed or removed without
// regenerating the catalogues.
//
// Run: npx tsx lib/i18n/i18n.test.ts

import { CATALOGS } from "./catalog";
import { collectMessageKeys } from "./collect-keys";
import { DEFAULT_LOCALE, LOCALES, isLocale } from "./locales";
import { interpolate, lookup } from "./translate";
import { en } from "./messages/en";
import { zhCN } from "./messages/zh-CN";
import { ja } from "./messages/ja";

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

console.log("i18n catalogue");

// Every locale has a table.
for (const l of LOCALES) {
  ok(l.id in CATALOGS, `${l.id} has a catalogue`);
}

// The generated key list is the single source of truth.
ok(en.length > 0, `the English key list is not empty (${en.length} keys)`);
ok(new Set(en).size === en.length, "the English key list has no duplicates");

// Every translated locale covers every key.
for (const l of LOCALES) {
  if (l.id === DEFAULT_LOCALE) continue;
  const table = CATALOGS[l.id];
  const missing = en.filter((k) => !(k in table));
  ok(
    missing.length === 0,
    `${l.id} covers every key${
      missing.length
        ? ` (missing ${missing.length}: ${missing.slice(0, 3).join(", ")})`
        : ""
    }`,
  );
}

/**
 * The placeholder slots of a template.
 *
 * A `{name?}` slot is optional: it carries something a language may not
 * need (an English plural suffix, say), so a translation may drop it.
 * Every other slot must survive, or the value disappears from the UI.
 */
function slots(template: string): { required: string[]; optional: string[] } {
  const required: string[] = [];
  const optional: string[] = [];
  for (const m of template.matchAll(/\{(\w+)(\??)\}/g)) {
    if (m[2] === "?") optional.push(m[1]);
    else required.push(m[1]);
  }
  return { required, optional };
}

for (const l of LOCALES) {
  if (l.id === DEFAULT_LOCALE) continue;
  const table = CATALOGS[l.id];
  const bad: string[] = [];
  for (const key of en) {
    const src = slots(key);
    const tgt = slots(table[key] ?? key);
    for (const s of src.required) {
      if (!tgt.required.includes(s) && !tgt.optional.includes(s)) {
        bad.push(`${key} (missing {${s}})`);
      }
    }
    // A translation must not invent slots the source does not have.
    for (const s of [...tgt.required, ...tgt.optional]) {
      if (!src.required.includes(s) && !src.optional.includes(s)) {
        bad.push(`${key} (extra {${s}})`);
      }
    }
  }
  ok(
    bad.length === 0,
    `${l.id} keeps every placeholder (${bad.slice(0, 3).join(", ")})`,
  );
}

console.log("i18n source coverage");

const { keys: sourceKeys, unresolved } = collectMessageKeys();

ok(
  unresolved.length === 0,
  `every t() call site resolves to a known table${
    unresolved.length ? ` (${unresolved.length} unresolved)` : ""
  }`,
);

// The generated catalogue is exactly the set of keys in the source.
const sourceSet = new Set(sourceKeys);
const catalogueSet = new Set<string>(en);
const missing = sourceKeys.filter((k) => !catalogueSet.has(k));
const stale = en.filter((k) => !sourceSet.has(k));
ok(
  missing.length === 0,
  `the catalogue lists every key in the source${
    missing.length ? ` (missing ${missing.length}: ${missing.slice(0, 3).join(", ")})` : ""
  }`,
);
ok(
  stale.length === 0,
  `the catalogue has no stale keys${
    stale.length ? ` (stale ${stale.length}: ${stale.slice(0, 3).join(", ")})` : ""
  }`,
);

console.log("i18n runtime");

// A missing translation degrades to English, not to a blank string.
ok(lookup(CATALOGS["zh-CN"], CATALOGS.en, "Cancel") === "取消", "a translated key resolves");
ok(lookup(CATALOGS["zh-CN"], CATALOGS.en, "Nope") === "Nope", "a missing key falls back to itself");
ok(lookup(undefined, CATALOGS.en, "Nope") === "Nope", "a missing locale falls back to English");

// Interpolation.
ok(interpolate("{0} of {1}", { 0: 3, 1: 9 }) === "3 of 9", "placeholders are replaced");
ok(interpolate("{0} B", { 0: 12 }) === "12 B", "a placeholder inside a word is replaced");
ok(interpolate("{0}", {}) === "{0}", "an unknown placeholder is left alone");
ok(interpolate("plain") === "plain", "a template without placeholders is untouched");

// An optional slot disappears when it has no value — that is how a
// language drops an English plural suffix.
ok(interpolate("{0} line{1?}", { 0: 1 }) === "1 line", "an optional slot without a value disappears");
ok(interpolate("{0} line{1?}", { 0: 3, 1: "s" }) === "3 lines", "an optional slot with a value is used");

// The translated locale keeps the same placeholders, so the interpolated
// result is still correct in that language.
ok(
  interpolate(lookup(CATALOGS["zh-CN"], CATALOGS.en, "{0} B"), { 0: 12 }) === "12 字节",
  "the Chinese template interpolates",
);
ok(
  interpolate(lookup(CATALOGS["zh-CN"], CATALOGS.en, "{0} process{1?}"), {
    0: 2,
    1: "es",
  }) === "2 个进程",
  "the Chinese template drops the English plural",
);

console.log("i18n locales");

ok(LOCALES.length >= 2, `at least two locales ship (${LOCALES.length})`);
ok(isLocale("en"), '"en" is a known locale');
ok(isLocale("zh-CN"), '"zh-CN" is a known locale');
ok(isLocale("ja"), '"ja" is a known locale');
ok(isLocale("ko"), '"ko" is a known locale');
ok(isLocale("ru"), '"ru" is a known locale');
ok(isLocale("es"), '"es" is a known locale');
ok(isLocale("pt-BR"), '"pt-BR" is a known locale');
ok(isLocale("de"), '"de" is a known locale');
ok(!isLocale("fr"), '"fr" is not a known locale');
ok(!isLocale(42), "a non-string is not a locale");

// The language switcher shows the native name, so it must be present.
for (const l of LOCALES) {
  ok(l.native.length > 0, `${l.id} has a native name`);
  ok(l.label.length > 0, `${l.id} has an English label`);
}

// The locale tables are the ones the runtime uses.
ok(CATALOGS["zh-CN"] === zhCN, "the runtime serves the zh-CN table");
ok(CATALOGS.ja === ja, "the runtime serves the ja table");

if (failures > 0) {
  console.log(`\n${failures} i18n check(s) failed.`);
  process.exit(1);
}
console.log("\nAll i18n checks passed.");
