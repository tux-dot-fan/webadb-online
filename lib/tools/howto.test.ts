// The HowTo schema of the tool pages.
//
// Every tool page spells out what to do, in three or four steps, in
// the page's own words. The `HowTo` in the page's JSON-LD says the
// same thing to a machine.
//
// Two things can silently break it:
//
//  1. A tool whose steps lose their title or their body — the schema
//     would claim a step that says nothing.
//  2. A tool page that forgets the schema — the steps would be in the
//     HTML but not in the data.
//
// Run: npx tsx lib/tools/howto.test.ts

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { howToJsonLd } from "./howto";
import { messagesFor } from "./messages";
import { TOOL_LOCALES, TOOLS } from "./registry";

const root = join(__dirname, "..", "..");

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

// Every tool block, and the key its messages live under.
const BLOCKS = [
  "uninstall",
  "export",
  "identity",
  "props",
  "apk",
  "freq",
  "db",
  "crash",
  "net",
  "battery",
  "sensor",
  "mirror",
  "control",
] as const;

console.log("the steps of every tool");

for (const locale of TOOL_LOCALES) {
  const messages = messagesFor(locale) as unknown as Record<
    string,
    { how?: { heading?: string; lead?: string; steps?: { title: string; body: string }[] } }
  >;
  for (const block of BLOCKS) {
    const steps = messages[block]?.how?.steps;
    ok(
      Array.isArray(steps) && steps.length >= 3,
      `${locale} · ${block} has at least three steps`,
      String(steps?.length),
    );
    ok(
      Array.isArray(steps) &&
        steps.every(
          (step) =>
            typeof step.title === "string" &&
            step.title.trim().length > 0 &&
            typeof step.body === "string" &&
            step.body.trim().length > 0,
        ),
      `${locale} · ${block} steps have a title and a body`,
    );
  }
}

console.log("the HowTo schema");

{
  const messages = messagesFor("en") as unknown as Record<
    string,
    {
      metaTitle?: string;
      metaDescription?: string;
      how?: { steps?: { title: string; body: string }[] };
    }
  >;
  const steps = messages.battery?.how?.steps ?? [];
  const schema = howToJsonLd(
    messages.battery?.metaTitle ?? "",
    messages.battery?.metaDescription ?? "",
    steps,
    "https://webadb.online/tools/battery-doctor/",
    "WebADB Tools",
  );

  ok(schema["@type"] === "HowTo", "the schema is a HowTo");
  ok(schema["@context"] === "https://schema.org", "the schema has the context");
  const list = schema.step as { position: number; name: string; text: string }[];
  ok(Array.isArray(list), "the schema has a step list");
  ok(
    list.length === steps.length && list.length > 0,
    "every step is in the schema",
    `${list.length} of ${steps.length}`,
  );
  ok(
    list.every((step, index) => step.position === index + 1),
    "the steps are numbered from one",
  );
  ok(
    list.every((step) => step.name === steps[step.position - 1]?.title),
    "the step names are the page's own",
  );
  ok(
    list.every((step) => step.text === steps[step.position - 1]?.body),
    "the step bodies are the page's own",
  );

  const empty = howToJsonLd("A tool", "A tool", [], "https://example.com", "X");
  ok(
    Array.isArray(empty.step) && (empty.step as unknown[]).length === 0,
    "a tool without steps still makes a valid schema",
  );
}

console.log("the built pages carry the schema");

{
  const outDir = join(root, "out", "tools");
  if (!existsSync(outDir)) {
    console.log("  skip the built pages (not built)");
  } else {
    for (const locale of TOOL_LOCALES) {
      for (const tool of TOOLS) {
        const file = join(outDir, tool.path, "index.html");
        const localized = join(outDir, locale, tool.path, "index.html");
        const target = existsSync(localized) ? localized : file;
        if (!existsSync(target)) continue;
        const html = readFileSync(target, "utf8");
        ok(
          html.includes('"@type":"HowTo"'),
          `${locale} · ${tool.id} carries a HowTo`,
        );
        ok(
          html.includes('"@type":"FAQPage"'),
          `${locale} · ${tool.id} carries the FAQ`,
        );
      }
    }
  }
}

if (failures > 0) {
  console.error(`\n${failures} howto check(s) failed`);
  process.exit(1);
}
console.log("all howto checks passed");
