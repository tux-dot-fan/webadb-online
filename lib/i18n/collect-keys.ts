/**
 * Collect every message key the UI uses.
 *
 * This is the single source of truth for the catalogue. Both the
 * generator (`scripts/i18n-keys.ts`) and the test
 * (`lib/i18n/i18n.test.ts`) call it, so a key can never drift between
 * "the UI uses it" and "the catalogue lists it".
 *
 * A key is discovered from three places:
 *
 *   1. `t("Some copy")` and `<Trans id="Some copy" …>` — literal keys.
 *   2. `t(x.label)` where `x.label` comes from a module-level table of
 *      user-visible strings (METRICS, SECTIONS, LEVEL_LABEL, …).
 *   3. The app registry (`lib/app-registry.tsx`), whose `title` and
 *      `description` fields are read through `t(app.title)`.
 *
 * The English source text *is* the key (gettext style), so English needs
 * no table: a missing key renders the key itself, which is already
 * correct English. Only the translated locales need entries.
 */

import * as fs from "fs";
import * as path from "path";
import * as ts from "typescript";

const ROOT = path.resolve(__dirname, "..", "..");
const COMPONENTS = path.join(ROOT, "components");
const REGISTRY = path.join(ROOT, "lib", "app-registry.tsx");

interface Table {
  /** Module-level variable name. */
  name: string;
  /** The initializer node. */
  init: ts.Expression;
}

interface FileInfo {
  file: string;
  src: string;
  sf: ts.SourceFile;
  /** Module-level `const X = …` declarations, by name. */
  tables: Map<string, Table>;
  /**
   * Identifiers in this file that are typed `AppDefinition` — registry
   * entries. `t(app.title)` reads one of their `title` / `description`
   * fields, so they resolve to the registry table.
   */
  appDefNames: Set<string>;
  /**
   * The app registry table, reachable from any file through
   * `REGISTERED_APPS` / `getApp(…)`. Registry `title` and `description`
   * fields are user-visible copy.
   */
  registry: Table | null;
}

// ── helpers ────────────────────────────────────────────────────────────────

function hasLetters(s: string): boolean {
  return /[A-Za-zÀ-ɏ぀-ヿ一-鿿]/.test(s);
}

/**
 * Fold a string expression into its literal value.
 *
 * A long message is often written as a concatenation of literals so it
 * stays readable in the source:
 *
 *     t("First line.\n\n" + "Second line.")
 *
 * The runtime sees one string, so the catalogue key must be the folded
 * value too — otherwise the lookup would never match. Returns `null`
 * when the expression contains anything that is not a literal.
 */
function foldString(expr: ts.Expression): string | null {
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
    return expr.text;
  }
  if (ts.isParenthesizedExpression(expr)) {
    return foldString(expr.expression);
  }
  if (
    ts.isBinaryExpression(expr) &&
    expr.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    const left = foldString(expr.left);
    if (left === null) return null;
    const right = foldString(expr.right);
    if (right === null) return null;
    return left + right;
  }
  return null;
}

/**
 * Does this look like code / an identifier rather than prose?
 *
 * Only applied to *table* values, where a row can mix copy (`label`)
 * with machine data (`key`). A literal that reached a `t()` call was
 * already vetted when it was written, so prose containing a semicolon
 * or an ampersand must not be discarded here.
 */
function looksLikeCode(s: string): boolean {
  if (!s.trim()) return true;
  if (/\n/.test(s)) return true;
  if (/^(https?:|\/)/.test(s)) return true;
  if (/[{}<>|&=`^~[\]]/.test(s.replace(/\{\w+\}/g, ""))) return true;
  if (/^[a-z][a-z0-9_-]*$/.test(s) && s.length <= 3) return true;
  if (/^\d+$/.test(s)) return true;
  return false;
}

/**
 * The property names whose values are user-visible copy.
 *
 * A table like `METRICS` holds both copy (`label`, `hint`) and machine
 * data (`key`), so only the copy fields are collected.
 */
const TEXT_FIELDS = new Set([
  "label",
  "hint",
  "title",
  "description",
  "message",
  "text",
  "placeholder",
  "name",
]);

/**
 * The user-visible strings inside a table.
 *
 * For an array of objects (`METRICS`) that means the `label` / `hint`
 * fields; the `key` field is machine data and is skipped. For a plain
 * record (`LEVEL_LABEL`) every string value is copy.
 */
function collectTableStrings(node: ts.Expression, out: string[]): void {
  if (ts.isArrayLiteralExpression(node)) {
    for (const el of node.elements) {
      if (ts.isObjectLiteralExpression(el)) {
        for (const prop of el.properties) {
          if (!ts.isPropertyAssignment(prop)) continue;
          const name = prop.name.getText();
          if (!TEXT_FIELDS.has(name)) continue;
          if (
            ts.isStringLiteral(prop.initializer) ||
            ts.isNoSubstitutionTemplateLiteral(prop.initializer)
          ) {
            out.push(prop.initializer.text);
          }
        }
      } else if (
        ts.isStringLiteral(el) ||
        ts.isNoSubstitutionTemplateLiteral(el)
      ) {
        out.push(el.text);
      }
    }
    return;
  }
  if (ts.isObjectLiteralExpression(node)) {
    // A plain record (`LEVEL_LABEL`, `PROGRESS_LABELS`) maps a machine
    // token to its display text, so *every* value is copy — the key is
    // the token, not a "label"/"hint" field name.
    for (const prop of node.properties) {
      if (!ts.isPropertyAssignment(prop)) continue;
      if (
        ts.isStringLiteral(prop.initializer) ||
        ts.isNoSubstitutionTemplateLiteral(prop.initializer)
      ) {
        out.push(prop.initializer.text);
      }
    }
  }
}

function moduleTables(sf: ts.SourceFile): Map<string, Table> {
  const tables = new Map<string, Table>();
  const walk = (n: ts.Node) => {
    if (ts.isVariableStatement(n)) {
      for (const d of n.declarationList.declarations) {
        if (
          ts.isIdentifier(d.name) &&
          d.initializer &&
          (ts.isArrayLiteralExpression(d.initializer) ||
            ts.isObjectLiteralExpression(d.initializer))
        ) {
          tables.set(d.name.text, { name: d.name.text, init: d.initializer });
        }
      }
    }
    n.forEachChild(walk);
  };
  walk(sf);
  return tables;
}

/** The nearest enclosing function-like node. */
function enclosingFunction(node: ts.Node): ts.Node | null {
  let cur: ts.Node | undefined = node;
  while (cur) {
    if (
      ts.isFunctionDeclaration(cur) ||
      ts.isFunctionExpression(cur) ||
      ts.isArrowFunction(cur) ||
      ts.isMethodDeclaration(cur)
    ) {
      return cur;
    }
    cur = cur.parent;
  }
  return null;
}

/**
 * Resolve the module-level table a `t(obj.prop)` call is reading from.
 *
 * Handles the shapes the UI uses:
 *   - `t(METRICS.find(...)!.label)`  → a local `const` bound to a table
 *   - `t(g.label)` inside `TABLE.map((g) => …)` → the mapped table
 *   - `t(app.title)` inside `TABLE.map((app) => …)` → the mapped table
 */
function resolveTable(
  info: FileInfo,
  obj: ts.Identifier,
  call: ts.Node,
): Table | null {
  // 1. A local `const obj = TABLE.…` binding.
  const fn = enclosingFunction(call);
  let found: Table | null = null;
  if (fn) {
    const walk = (n: ts.Node) => {
      if (found) return;
      if (
        ts.isVariableDeclaration(n) &&
        ts.isIdentifier(n.name) &&
        n.name.text === obj.text &&
        n.initializer
      ) {
        const root = rootIdentifier(n.initializer);
        if (root) {
          const t = info.tables.get(root);
          if (t) found = t;
          if (!found) found = registryTableFor(info, n.initializer);
        }
      }
      n.forEachChild(walk);
    };
    walk(fn);
    if (found) return found;

    // 2. A callback parameter of `TABLE.map((obj) => …)`. The `.map()`
    //    call is an *ancestor* of the `t()` call, so walk up the chain.
    let anc: ts.Node | undefined = call.parent;
    while (anc && !found) {
      if (
        ts.isCallExpression(anc) &&
        ts.isPropertyAccessExpression(anc.expression) &&
        anc.expression.name.text === "map" &&
        anc.arguments.length === 1
      ) {
        const arg = anc.arguments[0];
        if (
          (ts.isArrowFunction(arg) || ts.isFunctionExpression(arg)) &&
          arg.parameters.length >= 1 &&
          ts.isIdentifier(arg.parameters[0].name) &&
          arg.parameters[0].name.text === obj.text
        ) {
          const root = rootIdentifier(anc.expression.expression);
          if (root) {
            const t = info.tables.get(root);
            if (t) found = t;
            if (!found) {
              found = registryTableFor(info, anc.expression.expression);
            }
            if (!found) {
              // `const features = REGISTERED_APPS.filter(…)` — follow
              // the local alias chain back to the registry.
              const alias = aliasChainRoot(info, root);
              if (alias === "REGISTERED_APPS" || alias === "getApp") {
                found = info.registry;
              }
            }
          }
        }
      }
      anc = anc.parent;
    }

    // 3. A `for`/`for…of` loop over a table.
    const walk3 = (n: ts.Node) => {
      if (found) return;
      if (
        (ts.isForOfStatement(n) || ts.isForInStatement(n)) &&
        ts.isVariableDeclarationList(n.initializer)
      ) {
        const decl = n.initializer.declarations[0];
        if (
          decl &&
          ts.isIdentifier(decl.name) &&
          decl.name.text === obj.text
        ) {
          const root = rootIdentifier(n.expression);
          if (root) {
            const t = info.tables.get(root);
            if (t) found = t;
          }
        }
      }
      n.forEachChild(walk3);
    };
    walk3(fn);
  }

  if (found) return found;

  // 4. The object itself is a module-level table.
  const direct = info.tables.get(obj.text);
  if (direct) return direct;

  // 5. A registry entry (`app: AppDefinition`).
  if (info.appDefNames.has(obj.text)) return info.registry;

  return null;
}

/**
 * Every identifier in a file that is typed `AppDefinition`.
 *
 * `AppDefinition` is the registry entry type, and only the registry
 * defines it, so an identifier with that type is always a registry
 * entry — whether it is a parameter, a local or a prop.
 */
function appDefinitionNames(sf: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  const visit = (n: ts.Node) => {
    const typeText = (t?: ts.TypeNode): string | null => {
      if (!t) return null;
      const text = t.getText();
      return text === "AppDefinition" ? text : null;
    };

    if (ts.isParameter(n) && ts.isIdentifier(n.name)) {
      if (typeText(n.type)) names.add(n.name.text);
    } else if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      typeText(n.type)
    ) {
      names.add(n.name.text);
    } else if (ts.isPropertySignature(n) && ts.isIdentifier(n.name)) {
      if (typeText(n.type)) names.add(n.name.text);
    } else if (ts.isBindingElement(n) && ts.isIdentifier(n.name)) {
      // `const { app }: DockItemProps` — the type is on the parent.
      const parent = n.parent.parent;
      if (ts.isVariableDeclaration(parent)) {
        if (typeText(parent.type)) names.add(n.name.text);
      } else if (ts.isParameter(parent)) {
        if (typeText(parent.type)) names.add(n.name.text);
      }
    }

    n.forEachChild(visit);
  };
  visit(sf);
  return names;
}

/**
 * The registry table, when `expr` reaches it.
 *
 * `REGISTERED_APPS` and `getApp(…)` both hand out registry entries, so
 * `t(app.title)` anywhere in the app resolves to the registry table.
 */
function registryTableFor(info: FileInfo, expr: ts.Expression): Table | null {
  if (!info.registry) return null;
  const root = rootIdentifier(expr);
  if (root === "REGISTERED_APPS" || root === "getApp") return info.registry;
  return null;
}

/**
 * The root identifier of a local `const NAME = …` binding.
 *
 * `const features = REGISTERED_APPS.filter(…)` makes `features` an
 * alias for the registry, so `features.map((app) => t(app.title))`
 * reads registry copy.
 */
function localAliasRoot(info: FileInfo, name: string): string | null {
  let found: string | null = null;
  const walk = (n: ts.Node) => {
    if (found) return;
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.name.text === name &&
      n.initializer
    ) {
      found = rootIdentifier(n.initializer);
    }
    n.forEachChild(walk);
  };
  walk(info.sf);
  return found;
}

/**
 * Follow a chain of local aliases back to its root.
 *
 * `const tiles = REGISTERED_APPS.filter(…)` and
 * `const pageItems = tiles.slice(…)` both point at the registry, so a
 * `t(app.title)` inside `pageItems.map((app) => …)` reads registry copy.
 * One hop is not enough here — the chain has to be walked to the end.
 */
function aliasChainRoot(info: FileInfo, name: string): string | null {
  let current: string | null = name;
  const seen = new Set<string>();
  for (let hop = 0; hop < 8 && current; hop++) {
    if (seen.has(current)) return current;
    seen.add(current);
    const next = localAliasRoot(info, current);
    if (!next || next === current) return current;
    current = next;
  }
  return current;
}

/** The left-most identifier of an expression chain. */
function rootIdentifier(expr: ts.Expression): string | null {
  let cur: ts.Expression = expr;
  for (;;) {
    if (ts.isIdentifier(cur)) return cur.text;
    if (ts.isPropertyAccessExpression(cur)) {
      cur = cur.expression;
      continue;
    }
    if (ts.isElementAccessExpression(cur)) {
      cur = cur.expression;
      continue;
    }
    if (ts.isParenthesizedExpression(cur)) {
      cur = cur.expression;
      continue;
    }
    if (ts.isCallExpression(cur)) {
      cur = cur.expression;
      continue;
    }
    if (ts.isAsExpression(cur)) {
      cur = cur.expression;
      continue;
    }
    if (ts.isNonNullExpression(cur)) {
      cur = cur.expression;
      continue;
    }
    if (ts.isPartiallyEmittedExpression(cur)) {
      cur = cur.expression;
      continue;
    }
    return null;
  }
}

/**
 * The tag name of the JSX element an attribute belongs to.
 *
 * `<Trans id="…">` is a `JsxOpeningElement`; `<Trans id="…" />` is a
 * `JsxSelfClosingElement`. Both must be recognised, otherwise the
 * self-closing form (which is the common one) silently drops its key.
 */
function jsxTagName(attr: ts.JsxAttribute): string | null {
  const owner = attr.parent.parent;
  if (ts.isJsxOpeningElement(owner) || ts.isJsxSelfClosingElement(owner)) {
    return owner.tagName.getText();
  }
  return null;
}

// ── main scan ──────────────────────────────────────────────────────────────

export interface ScanResult {
  /** Every message key, sorted. */
  keys: string[];
  /**
   * `t(x)` calls whose key could not be resolved statically — the table
   * they read from was not recognised. These are a warning: the string
   * may be missing from the catalogue and fall back to English.
   */
  unresolved: string[];
}

/**
 * The `REGISTERED_APPS` table from `lib/app-registry.tsx`.
 *
 * It is exported, so it is not in any file's local module tables — but
 * its `title` / `description` fields are user-visible copy and are read
 * through `t(app.title)` all over the app.
 */
function registryTable(): Table | null {
  const src = fs.readFileSync(REGISTRY, "utf8");
  const sf = ts.createSourceFile(
    REGISTRY,
    src,
    ts.ScriptTarget.ESNext,
    true,
    ts.ScriptKind.TSX,
  );
  const tables = moduleTables(sf);
  return tables.get("REGISTERED_APPS") ?? null;
}

export function collectMessageKeys(): ScanResult {
  const files: string[] = [];
  for (const f of fs.readdirSync(COMPONENTS)) {
    if (f.endsWith(".tsx")) files.push(path.join(COMPONENTS, f));
  }
  files.push(REGISTRY);

  const keys = new Set<string>();
  const unresolved: string[] = [];

  // The registry table, shared by every file.
  const registry = registryTable();

  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    const sf = ts.createSourceFile(
      file,
      src,
      ts.ScriptTarget.ESNext,
      true,
      file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const info: FileInfo = {
      file,
      src,
      sf,
      tables: moduleTables(sf),
      appDefNames: appDefinitionNames(sf),
      registry,
    };
    scanFile(info, keys, unresolved);
  }

  // Registry titles and descriptions are read through `t(app.title)` in
  // other files, so the table scan above cannot see them. Pick them up
  // explicitly.
  {
    const src = fs.readFileSync(REGISTRY, "utf8");
    const sf = ts.createSourceFile(
      REGISTRY,
      src,
      ts.ScriptTarget.ESNext,
      true,
      ts.ScriptKind.TSX,
    );
    const visit = (n: ts.Node) => {
      if (
        ts.isPropertyAssignment(n) &&
        (n.name.getText() === "title" || n.name.getText() === "description") &&
        ts.isStringLiteral(n.initializer)
      ) {
        const v = n.initializer.text;
        if (v && hasLetters(v)) keys.add(v);
      }
      n.forEachChild(visit);
    };
    visit(sf);
  }

  return { keys: [...keys].sort(), unresolved };
}

function scanFile(
  info: FileInfo,
  keys: Set<string>,
  unresolved: string[],
): void {
  const { sf } = info;

  const visit = (n: ts.Node) => {
    // t("literal")
    if (
      ts.isCallExpression(n) &&
      ts.isIdentifier(n.expression) &&
      n.expression.text === "t" &&
      n.arguments.length >= 1
    ) {
      const arg = n.arguments[0];
      const folded = foldString(arg);
      if (folded !== null) {
        // A literal passed to `t()` is copy by definition — prose that
        // happens to contain a semicolon must survive.
        if (folded && hasLetters(folded)) keys.add(folded);
      } else if (ts.isPropertyAccessExpression(arg)) {
        const table =
          resolveTable(info, arg.expression as ts.Identifier, n) ??
          registryTableFor(info, arg.expression);
        if (table) {
          const values: string[] = [];
          collectTableStrings(table.init, values);
          for (const v of values) {
            if (v && hasLetters(v) && !looksLikeCode(v)) keys.add(v);
          }
        } else {
          unresolved.push(`${info.file}: t(${arg.getText()})`);
        }
      } else if (ts.isElementAccessExpression(arg)) {
        const root = rootIdentifier(arg.expression);
        const table = root ? info.tables.get(root) : null;
        if (table) {
          const values: string[] = [];
          collectTableStrings(table.init, values);
          for (const v of values) {
            if (v && hasLetters(v) && !looksLikeCode(v)) keys.add(v);
          }
        } else {
          unresolved.push(`${info.file}: t(${arg.getText()})`);
        }
      }
    }

    // <Trans id="literal" …>
    // Only the `id` prop of an actual <Trans> element — a plain
    // `id="foo"` on a DOM element is an identifier, not copy.
    if (
      ts.isJsxAttribute(n) &&
      n.name.getText() === "id" &&
      n.initializer &&
      jsxTagName(n) === "Trans"
    ) {
      const init = n.initializer;
      if (ts.isStringLiteral(init)) {
        const v = init.text;
        if (v && hasLetters(v)) keys.add(v);
      }
    }

    n.forEachChild(visit);
  };
  visit(sf);
}
