// Desktop-mode context menu policy + theme helpers.
//
// The interesting part cannot be checked by clicking around in a browser:
// *which* element keeps the browser's native menu. The rules are subtle —
// xterm.js hides a textarea inside the terminal and moves it under the
// cursor on right-click, so the terminal must NOT fall back to the native
// menu even though the event lands on a textarea.
//
// Run: npx tsx lib/context-menu-policy.test.ts

import {
  NATIVE_MENU_SELECTOR,
  shouldSuppressNativeContextMenu,
} from "./context-menu-policy";
import { THEME_STORAGE_KEY, readStoredTheme, resolveTheme } from "./theme";

/* ── a tiny DOM stand-in ─────────────────────────────────────────────── */

/**
 * The policy only needs `closest`, so a chain of objects that answer
 * `closest(selector)` with the nearest matching ancestor is enough.
 */
function el(
  tag: string,
  opts: {
    editable?: boolean;
    inXterm?: boolean;
    parent?: FakeEl | null;
  } = {},
): FakeEl {
  const node: {
    tag: string;
    editable: boolean;
    inXterm: boolean;
    parent: FakeEl | null;
    closest(selector: string): HTMLElement | null;
  } = {
    tag,
    editable: opts.editable ?? false,
    inXterm: opts.inXterm ?? false,
    parent: opts.parent ?? null,
    closest: () => null,
  };
  node.closest = (selector: string) => {
    if (selector === NATIVE_MENU_SELECTOR) {
      if (node.editable) return node as unknown as HTMLElement;
      return node.parent ? node.parent.closest(selector) : null;
    }
    // Any other selector (".xterm-container") is answered by walking up.
    if (selector === ".xterm-container") {
      if (node.inXterm) return node as unknown as HTMLElement;
      return node.parent ? node.parent.closest(selector) : null;
    }
    return null;
  };
  return node as unknown as FakeEl;
}

interface FakeEl {
  closest(selector: string): HTMLElement | null;
}

/* ── checks ──────────────────────────────────────────────────────────── */

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

console.log("context menu policy");

// A plain surface: the app owns the right-click.
ok(shouldSuppressNativeContextMenu(el("div") as unknown as EventTarget), "plain element is suppressed");

// An input: the browser's Cut/Copy/Paste is the right answer there.
ok(
  !shouldSuppressNativeContextMenu(el("input", { editable: true }) as unknown as EventTarget),
  "input keeps the native menu",
);
ok(
  !shouldSuppressNativeContextMenu(el("textarea", { editable: true }) as unknown as EventTarget),
  "textarea keeps the native menu",
);
ok(
  !shouldSuppressNativeContextMenu(el("div", { editable: true }) as unknown as EventTarget),
  "contenteditable keeps the native menu",
);

// A child of a textarea still counts as editable (the walk goes up).
const childOfTextarea = el("span", { parent: el("textarea", { editable: true }) });
ok(
  !shouldSuppressNativeContextMenu(childOfTextarea as unknown as EventTarget),
  "child of a textarea keeps the native menu",
);

// xterm.js' hidden helper textarea must NOT keep the native menu — the
// terminal has its own menu and the browser one would double up.
const xtermTextarea = el("textarea", { editable: true, inXterm: true });
ok(
  shouldSuppressNativeContextMenu(xtermTextarea as unknown as EventTarget),
  "the terminal's helper textarea is suppressed",
);

// An element inside the terminal (not editable) is suppressed too.
const insideTerminal = el("span", { parent: el("div", { inXterm: true }) });
ok(
  shouldSuppressNativeContextMenu(insideTerminal as unknown as EventTarget),
  "anything inside the terminal is suppressed",
);

// A null target (detached node) must not throw.
ok(shouldSuppressNativeContextMenu(null), "a null target is suppressed");

console.log("theme");

// The storage key is shared with the inline boot script in app/layout.tsx
// and with the Settings toggle — changing it would break the no-flash boot.
ok(THEME_STORAGE_KEY === "webadb.online:theme", "the theme storage key is unchanged");

// Without a stored choice and without an OS preference the app is light.
const stored = readStoredTheme();
ok(stored === null || stored === "light" || stored === "dark", "the stored theme is a valid value");
ok(
  ["light", "dark"].includes(resolveTheme()),
  "the resolved theme is always light or dark",
);

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nall context-menu checks passed");
