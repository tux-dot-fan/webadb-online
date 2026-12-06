/**
 * i18n extraction / codemod for webadb.online.
 *
 * The site has ~600 distinct user-visible strings spread over 26
 * components. Editing them by hand is slow and easy to get wrong, so
 * this script uses the TypeScript compiler API to find them and rewrite
 * the source mechanically.
 *
 * ── Key format ──────────────────────────────────────────────────────────
 * The English source text *is* the key (gettext style):
 *
 *   <button>Cancel</button>          ->  {t("Cancel")}
 *   <h4>Components ({n})</h4>        ->  {t("Components ({0})", { 0: n })}
 *   <p>Pick a <code>.apk</code></p>  ->  <Trans id="Pick a {0}" values={{0: <code>.apk</code>}} />
 *   {m === "all" ? "All" : "System"}  ->  {m === "all" ? t("All") : t("System")}
 *
 * That buys three things:
 *   1. The key set is derived from the code, so it can never drift.
 *   2. English needs no table at all - a missing key renders the key,
 *      which is already correct English.
 *   3. Translators see the source string next to the translation.
 *
 * Because the key *is* the English text, a value pulled out of a data
 * table (`m.label`) can be translated at the point of use with
 * `t(m.label)` - no separate key namespace is needed.
 *
 * ── Why a "run" is one key ──────────────────────────────────────────────
 * JSX splits a sentence into several text nodes whenever an inline
 * element interrupts it ("Pick a " + <code>.apk</code> + " from your
 * computer"). Translating those fragments separately produces garbage,
 * so the codemod treats a maximal run of adjacent text/expression/
 * inline-element children as ONE translation unit.
 *
 * ── Usage ───────────────────────────────────────────────────────────────
 *   npx tsx scripts/i18n-extract.ts --report   # list candidates, change nothing
 *   npx tsx scripts/i18n-extract.ts --apply    # rewrite components + emit en.ts
 *
 * Re-running --apply is idempotent: already-translated runs are
 * recognised and left alone.
 */
import * as ts from "typescript";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");
const COMPONENTS = path.join(ROOT, "components");
const REGISTRY = path.join(ROOT, "lib", "app-registry.tsx");

/**
 * JSX attributes whose string value is shown to the user.
 *
 * Deliberately an allowlist: `name`, `id`, `type`, `value`, `href` and
 * friends are machine identifiers and must never be translated.
 */
const TEXT_PROPS = new Set([
  "title",
  "aria-label",
  "placeholder",
  "alt",
  "label",
  "hint",
  "emptyLabel",
  "description",
  "desc",
  "message",
  "tooltip",
  "caption",
  "confirmLabel",
  "cancelLabel",
  "okLabel",
  "errorLabel",
  "emptyText",
  "actionLabel",
]);

/**
 * Inline elements that may appear *inside* a sentence. They become
 * `{n}` placeholders so the sentence stays one translatable unit.
 */
const INLINE_ELEMENTS = new Set([
  "code",
  "b",
  "strong",
  "em",
  "i",
  "span",
  "a",
  "mark",
  "small",
  "sub",
  "sup",
  "abbr",
  "kbd",
  "samp",
]);

/** Elements whose text content is code, not prose. */
const CODE_ELEMENTS = new Set(["pre", "code", "kbd", "samp", "var"]);

/** A string with at least one letter - the minimum for a translatable. */
function hasLetters(s: string): boolean {
  return /[A-Za-z]/.test(s);
}

/**
 * True when the text looks like a machine token rather than prose:
 * a path, a URL, a CSS-ish identifier, an ALL-CAPS constant.
 *
 * These are never translated - they are code, not copy.
 */
function looksLikeCode(s: string): boolean {
  if (!s) return true;
  if (/^(https?:|\/|[a-z-]+\.[a-z]{2,})/.test(s)) return true;
  if (/^[a-z_]+$/.test(s) && s.length < 20) return true; // snake_case id
  if (/^[A-Z_]{2,}$/.test(s)) return true; // SCREAMING_CASE
  return false;
}

/**
 * Decode the HTML entities that JSX text may contain.
 *
 * React decodes entities in JSX text at compile time, so `&ldquo;`
 * reaches the user as `"`. The key has to hold the decoded character,
 * otherwise the translation would show the raw entity.
 */
const ENTITIES: Record<string, string> = {
  "&ldquo;": "“",
  "&rdquo;": "”",
  "&lsquo;": "‘",
  "&rsquo;": "’",
  "&mdash;": "—",
  "&ndash;": "–",
  "&hellip;": "…",
  "&times;": "×",
  "&middot;": "·",
  "&laquo;": "«",
  "&raquo;": "»",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&nbsp;": " ",
};

function decodeEntities(s: string): string {
  return s.replace(/&[a-zA-Z#0-9]+;/g, (m) => ENTITIES[m] ?? m);
}

/**
 * Babel's JSX text normalisation: trim each line, drop blank lines,
 * join with a single space.
 *
 * This is exactly what React renders, so the key we derive from it is
 * the text the user actually sees.
 */
function normalizeJsxText(raw: string): string {
  const lines = raw.split(/\r\n|\n|\r/);
  let lastNonEmpty = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/[^ \t]/.test(lines[i])) lastNonEmpty = i;
  }
  let out = "";
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].replace(/\t/g, " ");
    if (i !== 0) line = line.replace(/^ +/, "");
    if (i !== lines.length - 1) line = line.replace(/ +$/, "");
    if (!line) continue;
    if (i !== lastNonEmpty) line += " ";
    out += line;
  }
  return decodeEntities(out);
}

function isBlank(s: string): boolean {
  return s.trim() === "";
}

// ── Edit machinery ─────────────────────────────────────────────────────────

interface Edit {
  start: number;
  end: number;
  text: string;
}

/**
 * Apply every edit fully contained in [start, end) to that slice of
 * `src`. Used to get the already-transformed source of a nested
 * element before it becomes a placeholder value.
 */
function applyEditsIn(
  src: string,
  start: number,
  end: number,
  edits: Edit[],
): string {
  const inner = edits
    .filter((e) => e.start >= start && e.end <= end)
    .sort((a, b) => a.start - b.start);
  let out = "";
  let pos = start;
  for (const e of inner) {
    out += src.slice(pos, e.start) + e.text;
    pos = e.end;
  }
  return out + src.slice(pos, end);
}

// ── Per-file analysis ─────────────────────────────────────────────────────

interface Finding {
  file: string;
  line: number;
  kind: string;
  key: string;
  context: string;
}

interface FileResult {
  file: string;
  edits: Edit[];
  findings: Finding[];
  needsHook: Set<string>;
  needsTrans: boolean;
  skipped: Finding[];
}

function lineOf(src: string, pos: number): number {
  return src.slice(0, pos).split("\n").length;
}

function isInsideCodeElement(node: ts.Node): boolean {
  let cur: ts.Node | undefined = node.parent;
  while (cur) {
    if (ts.isJsxElement(cur)) {
      if (CODE_ELEMENTS.has(cur.openingElement.tagName.getText())) return true;
    }
    cur = cur.parent;
  }
  return false;
}

function componentName(fn: ts.Node): string | null {
  if (ts.isFunctionDeclaration(fn) && fn.name) return fn.name.text;
  if (ts.isFunctionExpression(fn) && fn.name) return fn.name.text;
  if (
    ts.isVariableDeclaration(fn) &&
    ts.isIdentifier(fn.name) &&
    fn.initializer &&
    (ts.isArrowFunction(fn.initializer) || ts.isFunctionExpression(fn.initializer))
  ) {
    return fn.name.text;
  }
  return null;
}

/** React components are capitalised by convention. */
function isComponentName(name: string | null): boolean {
  return !!name && /^[A-Z]/.test(name);
}

function collectFunctions(node: ts.Node, out: ts.Node[]): void {
  if (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node)
  ) {
    out.push(node);
  }
  node.forEachChild((c) => collectFunctions(c, out));
}

/** Does this source already call t() / render <Trans>? */
function isAlreadyTranslated(source: string): boolean {
  return /(^|[^\w.$])t\s*\(/.test(source) || /<Trans\b/.test(source);
}

/** Is this expression a plain value (no call, no object/array literal)? */
function isSimpleValue(expr: ts.Expression): boolean {
  return (
    ts.isIdentifier(expr) ||
    ts.isPropertyAccessExpression(expr) ||
    ts.isElementAccessExpression(expr) ||
    ts.isNumericLiteral(expr) ||
    ts.isParenthesizedExpression(expr)
  );
}

/**
 * The literal *branches* of a conditional expression.
 *
 * The condition itself is never a branch - `x === "a" ? "Yes" : "No"`
 * has two translatable branches, not three.
 */
function literalLeaves(expr: ts.Expression): ts.StringLiteral[] | null {
  if (!ts.isConditionalExpression(expr)) return null;
  const out: ts.StringLiteral[] = [];
  const walkBranch = (e: ts.Expression): boolean => {
    if (ts.isConditionalExpression(e)) {
      return walkBranch(e.whenTrue) && walkBranch(e.whenFalse);
    }
    if (ts.isStringLiteral(e)) {
      out.push(e);
      return true;
    }
    return false;
  };
  return walkBranch(expr.whenTrue) && walkBranch(expr.whenFalse) ? out : null;
}

/**
 * Rebuild a conditional expression so each literal branch becomes a
 * `t("...")` call.
 */
function rewriteConditional(
  src: string,
  sf: ts.SourceFile,
  expr: ts.ConditionalExpression,
): string {
  const rebuild = (e: ts.Expression): string => {
    if (ts.isStringLiteral(e)) {
      const v = e.text;
      return hasLetters(v) && !looksLikeCode(v)
        ? `t(${JSON.stringify(v)})`
        : JSON.stringify(v);
    }
    if (ts.isConditionalExpression(e)) {
      return `(${rebuild(e.condition)} ? ${rebuild(e.whenTrue)} : ${rebuild(e.whenFalse)})`;
    }
    return src.slice(e.getStart(sf), e.getEnd());
  };
  return rebuild(expr);
}

/**
 * The nearest enclosing JSX attribute of this node, if any.
 *
 * Used to keep the conditional pass away from attributes that are not
 * user-visible text - `className={open ? "is-active" : ""}` must never
 * be rewritten.
 */
function enclosingJsxAttribute(node: ts.Node): ts.JsxAttribute | null {
  let cur: ts.Node | undefined = node.parent;
  while (cur) {
    if (ts.isJsxAttribute(cur)) return cur;
    if (ts.isJsxElement(cur) || ts.isJsxFragment(cur)) return null;
    cur = cur.parent;
  }
  return null;
}

/**
 * Is this conditional rendered in JSX (as an attribute value or a
 * child expression)? Only then can `t()` be used inline.
 */
function isInJsxContext(node: ts.Node): boolean {
  let cur: ts.Node | undefined = node.parent;
  while (cur) {
    if (ts.isJsxAttribute(cur)) return true;
    if (ts.isJsxExpression(cur)) {
      const p = cur.parent;
      if (p && (ts.isJsxElement(p) || ts.isJsxFragment(p))) return true;
    }
    if (
      ts.isFunctionDeclaration(cur) ||
      ts.isFunctionExpression(cur) ||
      ts.isArrowFunction(cur)
    ) {
      return false;
    }
    cur = cur.parent;
  }
  return false;
}

/** The component that lexically encloses this node, if any. */
function enclosingComponent(node: ts.Node): string | null {
  let cur: ts.Node | undefined = node.parent;
  while (cur) {
    const name = componentName(cur);
    if (isComponentName(name)) return name;
    cur = cur.parent;
  }
  return null;
}

// ── Parts of a translation run ────────────────────────────────────────────

interface Part {
  kind: "text" | "hole";
  text?: string;
  source?: string;
  isNode?: boolean;
}

interface RunResult {
  template: string;
  vars: { name: string; source: string; isNode: boolean }[];
}

function buildRun(
  src: string,
  sf: ts.SourceFile,
  run: ts.Node[],
  findings: Finding[],
  file: string,
  comp: string | null,
  edits: Edit[],
): RunResult | null {
  const parts: Part[] = [];
  let hasText = false;
  // True while the run consists only of conditional expressions, which
  // the conditional pass already rewrote in place.
  let onlyConditionals = true;

  const addHole = (source: string, isNode: boolean) => {
    parts.push({ kind: "hole", source, isNode });
    onlyConditionals = false;
  };

  for (const c of run) {
    if (ts.isJsxText(c)) {
      const norm = normalizeJsxText(c.text);
      if (!norm) continue;
      parts.push({ kind: "text", text: norm });
      onlyConditionals = false;
      if (hasLetters(norm) && !looksLikeCode(norm)) hasText = true;
      continue;
    }
    if (ts.isJsxExpression(c)) {
      const expr = c.expression;
      if (!expr) continue;
      if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
        const value = expr.text;
        parts.push({ kind: "text", text: value });
        onlyConditionals = false;
        if (value && hasLetters(value) && !looksLikeCode(value)) hasText = true;
        continue;
      }
      if (ts.isTemplateExpression(expr)) {
        let text = expr.head.text;
        const holes: string[] = [];
        expr.templateSpans.forEach((span) => {
          text += "\u0000" + span.literal.text;
          holes.push(src.slice(span.expression.getStart(sf), span.expression.getEnd()));
        });
        const segments = text.split("\u0000");
        segments.forEach((seg, i) => {
          if (seg) parts.push({ kind: "text", text: seg });
          if (i < holes.length) addHole(holes[i], false);
        });
        onlyConditionals = false;
        if (hasLetters(text)) hasText = true;
        continue;
      }
      if (ts.isConditionalExpression(expr)) {
        // The conditional pass already rewrote the branches into t().
        const source = applyEditsIn(
          src,
          expr.getStart(sf),
          expr.getEnd(),
          edits,
        );
        parts.push({ kind: "hole", source, isNode: false });
        continue;
      }
      if (isSimpleValue(expr)) {
        addHole(src.slice(expr.getStart(sf), expr.getEnd()), false);
        continue;
      }
      return null; // not translatable
    }
    // Inline element -> hole whose value is a ReactNode.
    const inner = applyEditsIn(src, c.getStart(sf), c.getEnd(), edits);
    parts.push({ kind: "hole", source: inner, isNode: true });
    onlyConditionals = false;
  }

  // A run made only of conditionals was already rewritten in place by
  // the conditional pass; wrapping it again would be wrong.
  if (onlyConditionals) return null;
  if (!hasText) return null;

  let template = "";
  const vars: { name: string; source: string; isNode: boolean }[] = [];
  for (const p of parts) {
    if (p.kind === "text") {
      template += p.text ?? "";
    } else {
      const name = String(vars.length);
      vars.push({ name, source: p.source ?? "", isNode: !!p.isNode });
      template += `{${name}}`;
    }
  }

  template = template.replace(/\s+/g, " ").trim();
  if (!template) return null;

  findings.push({
    file,
    line: lineOf(src, run[0].getStart(sf)),
    kind: vars.some((v) => v.isNode) ? "run+node" : "run",
    key: template,
    context: comp ?? "(module scope)",
  });

  return { template, vars };
}

// ── File processing ───────────────────────────────────────────────────────

function processFile(file: string): FileResult {
  const src = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(
    file,
    src,
    ts.ScriptTarget.ESNext,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

  const edits: Edit[] = [];
  const findings: Finding[] = [];
  const skipped: Finding[] = [];
  const needsHook = new Set<string>();
  let needsTrans = false;

  /** Add an edit, dropping any edit it supersedes. */
  const addEdit = (start: number, end: number, text: string) => {
    for (let k = edits.length - 1; k >= 0; k--) {
      if (edits[k].start >= start && edits[k].end <= end) edits.splice(k, 1);
    }
    edits.push({ start, end, text });
  };

  /** Is this range already covered by an edit that rewrites it wholesale? */
  const isCovered = (start: number, end: number): boolean =>
    edits.some((e) => e.start <= start && e.end >= end);

  // ── Pass 1: conditional expressions ───────────────────────────────────
  // `cond ? "A" : "B"` becomes `cond ? t("A") : t("B")` wherever it is
  // rendered. This runs first so the run pass can see the rewritten
  // source when a conditional is embedded in a sentence.
  {
    const conds: ts.ConditionalExpression[] = [];
    const walk = (n: ts.Node) => {
      if (ts.isConditionalExpression(n)) conds.push(n);
      n.forEachChild(walk);
    };
    sf.forEachChild(walk);

    // Outermost first: rewriting an outer conditional already rewrites
    // every nested one, so a nested conditional must never be rewritten
    // again on its own (that would clobber the outer replacement).
    conds.sort((a, b) => a.getStart(sf) - b.getStart(sf));

    for (const cond of conds) {
      if (isCovered(cond.getStart(sf), cond.getEnd())) continue;
      if (!isInJsxContext(cond)) continue;
      if (isInsideCodeElement(cond)) continue;
      // A conditional inside a non-text attribute (usually className)
      // is a machine value, not copy.
      const attr = enclosingJsxAttribute(cond);
      if (attr) {
        const attrName = attr.name.getText();
        if (!TEXT_PROPS.has(attrName)) continue;
      }
      const leaves = literalLeaves(cond);
      if (!leaves) continue;
      const translatable = leaves.filter(
        (l) => hasLetters(l.text) && !looksLikeCode(l.text),
      );
      if (translatable.length === 0) continue;
      const comp = enclosingComponent(cond);
      if (!comp) {
        skipped.push({
          file,
          line: lineOf(src, cond.getStart(sf)),
          kind: "cond-scope",
          key: translatable.map((l) => l.text).join(" / "),
          context: "(not inside a component)",
        });
        continue;
      }
      const source = src.slice(cond.getStart(sf), cond.getEnd());
      if (isAlreadyTranslated(source)) continue;
      for (const l of translatable) {
        findings.push({
          file,
          line: lineOf(src, l.getStart(sf)),
          kind: "cond-branch",
          key: l.text,
          context: comp,
        });
      }
      needsHook.add(comp);
      addEdit(
        cond.getStart(sf),
        cond.getEnd(),
        rewriteConditional(src, sf, cond),
      );
    }
  }

  // ── Pass 2: attributes ────────────────────────────────────────────────
  // (attribute edits are independent of the conditional edits above)
  {
    const walk = (n: ts.Node) => {
      if (ts.isJsxAttribute(n) && n.initializer) {
        const name = n.name.getText();
        const init = n.initializer;
        if (
          TEXT_PROPS.has(name) &&
          ts.isStringLiteral(init) &&
          !isInsideCodeElement(n)
        ) {
          const value = init.text;
          const source = src.slice(init.getStart(sf), init.getEnd());
          if (
            value &&
            hasLetters(value) &&
            !looksLikeCode(value) &&
            !isAlreadyTranslated(source)
          ) {
            const comp = enclosingComponent(n);
            if (!comp) {
              skipped.push({
                file,
                line: lineOf(src, n.getStart(sf)),
                kind: "attr-scope",
                key: value,
                context: `${name} (not inside a component)`,
              });
            } else {
              findings.push({
                file,
                line: lineOf(src, n.getStart(sf)),
                kind: "attr",
                key: value,
                context: `${name} @ ${comp}`,
              });
              needsHook.add(comp);
              addEdit(
                init.getStart(sf),
                init.getEnd(),
                `{t(${JSON.stringify(value)})}`,
              );
            }
          }
        }
      }
      n.forEachChild(walk);
    };
    sf.forEachChild(walk);
  }

  // ── Pass 3: JSX child runs (deepest element first) ────────────────────
  const elements: ts.Node[] = [];
  const collectElements = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) elements.push(node);
    node.forEachChild(collectElements);
  };
  collectElements(sf);
  // Deepest-first: a nested element starts later in the file than its
  // parent, so a descending sort guarantees children are done first.
  elements.sort((a, b) => b.getStart(sf) - a.getStart(sf));

  for (const el of elements) {
    // `<pre>` and `<code>` hold code, not copy.
    if (
      ts.isJsxElement(el) &&
      CODE_ELEMENTS.has(el.openingElement.tagName.getText())
    ) {
      continue;
    }
    if (isInsideCodeElement(el)) continue;

    // `el.children` is the JSX child list. `getChildren()` would wrap
    // it in a SyntaxList node and hide the text nodes.
    const children: readonly ts.Node[] =
      ts.isJsxElement(el) || ts.isJsxFragment(el) ? el.children : [];

    let i = 0;
    while (i < children.length) {
      const child = children[i];

      if (ts.isJsxText(child) && isBlank(child.text)) {
        i++;
        continue;
      }

      // Collect a maximal run.
      //
      // Whitespace-only JSX text renders as nothing, so it must not end
      // a run: "and tick{" "}<em>Always allow</em>." is one sentence,
      // and splitting it would leave a dangling "and tick" key.
      const run: ts.Node[] = [];
      let j = i;
      while (j < children.length) {
        const c = children[j];
        if (ts.isJsxText(c)) {
          if (isBlank(c.text)) {
            j++;
            continue;
          }
          run.push(c);
          j++;
          continue;
        }
        if (ts.isJsxExpression(c)) {
          const expr = c.expression;
          if (!expr) break;
          if (isAlreadyTranslated(src.slice(c.getStart(sf), c.getEnd()))) break;
          run.push(c);
          j++;
          continue;
        }
        if (ts.isJsxElement(c) || ts.isJsxFragment(c)) {
          const tag = ts.isJsxElement(c) ? c.openingElement.tagName.getText() : "";
          if (!INLINE_ELEMENTS.has(tag)) break;
          run.push(c);
          j++;
          continue;
        }
        break;
      }

      if (run.length === 0) {
        i++;
        continue;
      }

      const comp = enclosingComponent(run[0]);
      const built = buildRun(src, sf, run, findings, file, comp, edits);
      if (!built) {
        i = j;
        continue;
      }

      const start = run[0].getStart(sf);
      const end = run[run.length - 1].getEnd();

      if (!comp) {
        skipped.push({
          file,
          line: lineOf(src, start),
          kind: "run-scope",
          key: built.template,
          context: "(not inside a component)",
        });
        i = j;
        continue;
      }

      needsHook.add(comp);

      const argEntries = built.vars.map((v) => `${v.name}: ${v.source}`).join(", ");
      const needsTransHere = built.vars.some((v) => v.isNode);
      const replacement = needsTransHere
        ? `<Trans id=${JSON.stringify(built.template)} values={{ ${argEntries} }} />`
        : built.vars.length > 0
        ? `{t(${JSON.stringify(built.template)}, { ${argEntries} })}`
        : `{t(${JSON.stringify(built.template)})}`;

      if (needsTransHere) needsTrans = true;

      addEdit(start, end, replacement);
      i = j;
    }
  }

  return { file, edits, findings, needsHook, needsTrans, skipped };
}

// ── Rewriting ─────────────────────────────────────────────────────────────

/** Insert `const { t } = useI18n();` into components that call t(). */
function injectHooks(src: string, file: string): string {
  const sf = ts.createSourceFile(
    file,
    src,
    ts.ScriptTarget.ESNext,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

  const fns: ts.Node[] = [];
  collectFunctions(sf, fns);

  const targets: ts.Node[] = [];
  for (const fn of fns) {
    const name = componentName(fn);
    if (!isComponentName(name)) continue;
    let usesT = false;
    const walk = (n: ts.Node) => {
      if (
        ts.isCallExpression(n) &&
        ts.isIdentifier(n.expression) &&
        n.expression.text === "t"
      ) {
        usesT = true;
      }
      n.forEachChild(walk);
    };
    walk(fn);
    if (usesT) targets.push(fn);
  }

  const inserts: { at: number; text: string }[] = [];
  for (const fn of targets) {
    let body: ts.Node | undefined;
    if (ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn)) {
      body = fn.body;
    } else if (
      ts.isVariableDeclaration(fn) &&
      fn.initializer &&
      (ts.isArrowFunction(fn.initializer) ||
        ts.isFunctionExpression(fn.initializer))
    ) {
      body = fn.initializer.body;
    }
    if (!body || !ts.isBlock(body)) continue;
    // Never insert a second hook into a function that already has one.
    const bodySrc = src.slice(body.getStart(sf), body.getEnd());
    if (/const\s*\{\s*t\s*\}\s*=\s*useI18n\(\)/.test(bodySrc)) continue;
    inserts.push({
      at: body.getStart(sf) + 1,
      text: "\n  const { t } = useI18n();",
    });
  }
  for (const ins of inserts.sort((a, b) => b.at - a.at)) {
    src = src.slice(0, ins.at) + ins.text + src.slice(ins.at);
  }

  if (targets.length > 0 && !/from "@\/lib\/i18n\/provider"/.test(src)) {
    const importStmt = 'import { useI18n } from "@/lib/i18n/provider";';
    const importRe = /^import[\s\S]*?;$/gm;
    let lastEnd = 0;
    let m: RegExpExecArray | null;
    while ((m = importRe.exec(src)) !== null) lastEnd = m.index + m[0].length;
    src =
      lastEnd > 0
        ? src.slice(0, lastEnd) + "\n" + importStmt + src.slice(lastEnd)
        : importStmt + "\n" + src;
  }

  return src;
}

/** Add the `Trans` import when a file renders <Trans>. */
function injectTransImport(src: string): string {
  if (!/<Trans\b/.test(src)) return src;
  if (/from "@\/lib\/i18n\/trans"/.test(src)) return src;
  const importStmt = 'import { Trans } from "@/lib/i18n/trans";';
  const importRe = /^import[\s\S]*?;$/gm;
  let lastEnd = 0;
  let m: RegExpExecArray | null;
  while ((m = importRe.exec(src)) !== null) lastEnd = m.index + m[0].length;
  return lastEnd > 0
    ? src.slice(0, lastEnd) + "\n" + importStmt + src.slice(lastEnd)
    : importStmt + "\n" + src;
}

function applyEdits(src: string, edits: Edit[]): string {
  const sorted = [...edits].sort((a, b) => b.start - a.start);
  let out = src;
  for (const e of sorted) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return out;
}

// ── Main ───────────────────────────────────────────────────────────────────

function main(): void {
  const args = process.argv.slice(2);
  const mode = args.includes("--apply") ? "apply" : "report";

  const files: string[] = [];
  for (const f of fs.readdirSync(COMPONENTS)) {
    if (f.endsWith(".tsx")) files.push(path.join(COMPONENTS, f));
  }
  files.push(REGISTRY);

  const results = files.map(processFile);
  const allFindings = results.flatMap((r) => r.findings);
  const allSkipped = results.flatMap((r) => r.skipped);

  // Registry titles/descriptions are data consumed by Workspace / Dash /
  // Settings. They become catalog entries but are not rewritten in place
  // (call sites read them through `t(app.title)`).
  const registryFindings: Finding[] = [];
  const regSrc = fs.readFileSync(REGISTRY, "utf8");
  const regSf = ts.createSourceFile(
    REGISTRY,
    regSrc,
    ts.ScriptTarget.ESNext,
    true,
    ts.ScriptKind.TSX,
  );
  const visitReg = (node: ts.Node) => {
    if (
      ts.isPropertyAssignment(node) &&
      (node.name.getText() === "title" ||
        node.name.getText() === "description") &&
      ts.isStringLiteral(node.initializer)
    ) {
      const v = node.initializer.text;
      if (v && hasLetters(v) && !looksLikeCode(v)) {
        registryFindings.push({
          file: REGISTRY,
          line: lineOf(regSrc, node.getStart(regSf)),
          kind: "registry",
          key: v,
          context: node.name.getText(),
        });
      }
    }
    node.forEachChild(visitReg);
  };
  regSf.forEachChild(visitReg);

  if (mode === "report") {
    const byFile: Record<string, number> = {};
    for (const f of allFindings) byFile[f.file] = (byFile[f.file] ?? 0) + 1;
    console.log("=== candidates per file ===");
    for (const [f, n] of Object.entries(byFile).sort((a, b) => b[1] - a[1])) {
      console.log(`${String(n).padStart(5)}  ${path.relative(ROOT, f)}`);
    }
    console.log(`\nregistry entries: ${registryFindings.length}`);
    console.log(`TOTAL: ${allFindings.length + registryFindings.length}`);
    if (allSkipped.length) {
      console.log(`\n=== SKIPPED (need manual handling): ${allSkipped.length} ===`);
      for (const s of allSkipped) {
        console.log(
          `  ${path.relative(ROOT, s.file)}:${s.line} [${s.kind}] ${JSON.stringify(s.key)} (${s.context})`,
        );
      }
    }
    console.log("\n=== keys ===");
    const keys = new Set<string>();
    for (const f of [...allFindings, ...registryFindings]) keys.add(f.key);
    for (const k of [...keys].sort()) console.log(k);
    return;
  }

  let broken = 0;
  for (const r of results) {
    if (r.edits.length === 0) continue;
    let src = applyEdits(fs.readFileSync(r.file, "utf8"), r.edits);
    src = injectHooks(src, r.file);
    src = injectTransImport(src);
    // Safety net: a rewrite that does not parse is a broken rewrite.
    const check = ts.createSourceFile(
      r.file,
      src,
      ts.ScriptTarget.ESNext,
      true,
      r.file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const diags = (check as unknown as { parseDiagnostics?: ts.Diagnostic[] })
      .parseDiagnostics;
    if (diags && diags.length > 0) {
      broken++;
      console.log(
        `SKIPPED ${path.relative(ROOT, r.file)} - rewrite does not parse ` +
          `(${diags.length} errors, first: ${ts.flattenDiagnosticMessageText(
            diags[0].messageText,
            " ",
          )})`,
      );
      continue;
    }
    fs.writeFileSync(r.file, src);
    console.log(
      `rewrote ${path.relative(ROOT, r.file)} (${r.edits.length} edits)`,
    );
  }
  if (broken > 0) {
    console.log(`\n${broken} file(s) left untouched because the rewrite did not parse.`);
  }

  const keys = new Set<string>();
  for (const f of [...allFindings, ...registryFindings]) keys.add(f.key);
  const sorted = [...keys].sort();
  const out =
    "// DO NOT EDIT - generated by `npx tsx scripts/i18n-extract.ts --apply`.\n" +
    "//\n" +
    "// The English source text is the key (gettext style), so English needs\n" +
    "// no table: a missing key renders the key itself, which is correct\n" +
    "// English. Translations live in `lib/i18n/messages/<locale>.ts`.\n" +
    "//\n" +
    "// Re-run the script after changing UI strings, then update the locale\n" +
    "// files. `npm test` fails when a locale is missing a key.\n" +
    "export const en = [\n" +
    sorted.map((k) => `  ${JSON.stringify(k)},`).join("\n") +
    "\n] as const;\n";
  fs.writeFileSync(path.join(ROOT, "lib/i18n/messages/en.ts"), out);
  console.log(`\nwrote lib/i18n/messages/en.ts (${sorted.length} keys)`);
}

main();
