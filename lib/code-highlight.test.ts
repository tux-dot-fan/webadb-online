// Syntax highlighter + command palette persistence.
//
// The highlighter is pure lexical classification, so it can be checked
// without a browser: the important invariants are that the tokens always
// re-assemble into the original source (no characters lost or duplicated)
// and that the obvious constructs get the right colour.
//
// Run: npx tsx lib/code-highlight.test.ts

import { detectLang, tokenize, type CodeLang } from "./code-highlight";
import {
  DEFAULT_COMMANDS,
  SAVED_COMMANDS_KEY,
  loadSavedCommands,
  newCommandId,
  saveSavedCommands,
} from "./shell-commands";

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

/* ── a minimal localStorage stand-in ─────────────────────────────────── */

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as unknown as Storage;

console.log("code highlighter");

const samples: { lang: CodeLang; src: string }[] = [
  { lang: "shell", src: "# a comment\nls -l /tmp | grep foo" },
  { lang: "shell", src: "echo \"hi $HOME\" && cat 'a b'" },
  { lang: "shell", src: "for z in a b; do echo $z; done" },
  { lang: "shell", src: "if [ -f x ]; then\n  rm -f x\nfi" },
  { lang: "python", src: "# comment\nprint('hi')" },
  { lang: "python", src: "def f(x):\n    return x ** 2" },
  { lang: "python", src: "s = \"a\" + 'b' + 3" },
];

for (const { lang, src } of samples) {
  const tokens = tokenize(src, lang);
  const rebuilt = tokens.map((t) => t.text).join("");
  ok(rebuilt === src, `${lang}: tokens reassemble into the source`);
  ok(tokens.length > 0, `${lang}: the source produces tokens`);
}

// Shell keywords and builtins are classified.
const shellTokens = tokenize("if ls $HOME", "shell");
ok(
  shellTokens.some((t) => t.kind === "keyword" && t.text === "if"),
  "shell: `if` is a keyword",
);
ok(
  shellTokens.some((t) => t.kind === "builtin" && t.text === "ls"),
  "shell: `ls` is a builtin",
);
ok(
  shellTokens.some((t) => t.kind === "variable" && t.text === "$HOME"),
  "shell: `$HOME` is a variable",
);

// A `#` inside a word is not a comment.
const hashTokens = tokenize("echo a#b", "shell");
ok(
  !hashTokens.some((t) => t.kind === "comment"),
  "shell: a `#` inside a word is not a comment",
);

// Strings are handled.
const strTokens = tokenize("echo 'a b'", "shell");
ok(
  strTokens.some((t) => t.kind === "string" && t.text === "'a b'"),
  "shell: a quoted string is one token",
);

// Python detection.
ok(detectLang("#!/bin/sh\nls") === "shell", "a sh shebang is shell");
ok(detectLang("#!/usr/bin/env python3\nprint(1)") === "python", "a python shebang is python");
ok(detectLang("ls -l") === "shell", "no shebang defaults to shell");

// Python keywords/builtins.
const pyTokens = tokenize("def print_len(x): pass", "python");
ok(
  pyTokens.some((t) => t.kind === "keyword" && t.text === "def"),
  "python: `def` is a keyword",
);
ok(
  pyTokens.some((t) => t.kind === "keyword" && t.text === "pass"),
  "python: `pass` is a keyword",
);

console.log("command palette");

ok(
  SAVED_COMMANDS_KEY === "webadb.shell.savedCommands",
  "the palette storage key is unchanged",
);
ok(DEFAULT_COMMANDS.length > 0, "the default palette is not empty");
ok(
  DEFAULT_COMMANDS.every((c) => c.id && c.label && c.command),
  "every default command has an id, a label and a command",
);
ok(
  new Set(DEFAULT_COMMANDS.map((c) => c.id)).size === DEFAULT_COMMANDS.length,
  "the default command ids are unique",
);

// Empty storage falls back to the defaults.
store.clear();
ok(
  loadSavedCommands().length === DEFAULT_COMMANDS.length,
  "an empty store falls back to the defaults",
);

// A stored list round-trips.
const custom = [{ id: "c-x", label: "X", command: "echo x" }];
saveSavedCommands(custom);
ok(
  loadSavedCommands().length === 1 &&
    loadSavedCommands()[0].command === "echo x",
  "a saved palette round-trips through localStorage",
);

// Corrupt JSON falls back to the defaults instead of throwing.
store.set(SAVED_COMMANDS_KEY, "{not json");
ok(
  loadSavedCommands().length === DEFAULT_COMMANDS.length,
  "a corrupt palette falls back to the defaults",
);

// An empty array falls back too (otherwise the user could never start over).
store.set(SAVED_COMMANDS_KEY, "[]");
ok(
  loadSavedCommands().length === DEFAULT_COMMANDS.length,
  "an empty palette falls back to the defaults",
);

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nall code-highlight checks passed");
