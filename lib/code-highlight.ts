/**
 * A tiny, dependency-free syntax highlighter.
 *
 * The Terminal sidebar lets the user edit shell snippets, and a wall of
 * uncoloured text is hard to review — a stray quote or an unclosed
 * `$(` is invisible in plain monospace. Prism / CodeMirror would do the
 * job, but they are heavy for what we need (two languages, a textarea
 * overlay) and this project deliberately keeps its dependency list
 * small, so we tokenise the source ourselves.
 *
 * The highlighter is intentionally *lexical*: it never evaluates the
 * code, it only classifies characters. That keeps it safe to run on
 * arbitrary device output.
 */

export type CodeLang = "shell" | "python";

export type TokenKind =
  | "text"
  | "comment"
  | "string"
  | "variable"
  | "keyword"
  | "builtin"
  | "operator"
  | "number";

export interface Token {
  kind: TokenKind;
  text: string;
}

/** Shell keywords — control flow and declarations. */
const SHELL_KEYWORDS = new Set([
  "if", "then", "else", "elif", "fi", "for", "while", "until", "do",
  "done", "case", "esac", "in", "function", "select", "time",
  "return", "break", "continue", "local", "export", "readonly",
  "declare", "typeset", "shift", "source", "eval", "exec", "exit",
  "trap", "set", "unset", "alias", "unalias", "test",
]);

/** Shell builtins and the tools we actually run on a device. */
const SHELL_BUILTINS = new Set([
  "cd", "echo", "printf", "pwd", "read", "ls", "cat", "grep", "sed",
  "awk", "find", "ps", "df", "du", "free", "top", "kill", "chmod",
  "chown", "mkdir", "rmdir", "cp", "mv", "ln", "touch", "stat", "head",
  "tail", "sort", "uniq", "wc", "xargs", "tar", "curl", "wget", "git",
  "pm", "am", "dumpsys", "getprop", "su", "sh", "bash", "adb", "sleep",
  "date", "whoami", "id", "env", "which", "type", "umask", "jobs", "wait",
  "true", "false", "basename", "dirname", "md5sum", "sha256sum", "dd",
  "tr", "cut", "paste", "diff", "tee", "seq", "expr", "bc",
]);

const PY_KEYWORDS = new Set([
  "and", "as", "assert", "async", "await", "break", "class", "continue",
  "def", "del", "elif", "else", "except", "finally", "for", "from",
  "global", "if", "import", "in", "is", "lambda", "nonlocal", "not",
  "or", "pass", "raise", "return", "try", "while", "with", "yield",
  "match", "case", "None", "True", "False",
]);

const PY_BUILTINS = new Set([
  "print", "len", "range", "open", "int", "str", "float", "list", "dict",
  "set", "tuple", "bool", "type", "super", "isinstance", "enumerate",
  "zip", "map", "filter", "sorted", "sum", "min", "max", "abs", "round",
  "input", "repr", "format", "getattr", "setattr", "hasattr", "bytes",
]);

/**
 * Guess the language of a snippet from its shebang. Shell is the
 * default — the sidebar injects everything into a POSIX shell.
 */
export function detectLang(code: string): CodeLang {
  const m = /^#!\s*(\S+)(?:\s+(\S+))?/.exec(code);
  if (!m) return "shell";
  const interpreter = `${m[1]} ${m[2] ?? ""}`.toLowerCase();
  if (interpreter.includes("python")) return "python";
  return "shell";
}

function tokenizeShell(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  const push = (kind: TokenKind, text: string) => {
    if (text) out.push({ kind, text });
  };

  while (i < src.length) {
    const ch = src[i];

    // A `#` only starts a comment at the beginning of a word.
    if (ch === "#" && (i === 0 || /\s/.test(src[i - 1]))) {
      let j = src.indexOf("\n", i);
      if (j === -1) j = src.length;
      push("comment", src.slice(i, j));
      i = j;
      continue;
    }

    // Single quotes — no escapes inside.
    if (ch === "'") {
      const j = src.indexOf("'", i + 1);
      const end = j === -1 ? src.length : j + 1;
      push("string", src.slice(i, end));
      i = end;
      continue;
    }

    // Double quotes — backslash escapes the next character.
    if (ch === '"') {
      let j = i + 1;
      while (j < src.length) {
        if (src[j] === "\\") { j += 2; continue; }
        if (src[j] === '"') { j += 1; break; }
        j += 1;
      }
      push("string", src.slice(i, j));
      i = j;
      continue;
    }

    // Variables: $VAR, ${VAR}, $?, $1, $@ …
    if (ch === "$") {
      let j = i + 1;
      if (src[j] === "{") {
        const close = src.indexOf("}", j);
        j = close === -1 ? src.length : close + 1;
      } else {
        while (j < src.length && /[A-Za-z0-9_@?#*!]/.test(src[j])) j += 1;
      }
      if (j === i + 1) {
        push("text", "$");
        i += 1;
        continue;
      }
      push("variable", src.slice(i, j));
      i = j;
      continue;
    }

    // Words: keywords, builtins and plain text.
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_.-]/.test(src[j])) j += 1;
      const word = src.slice(i, j);
      const kind: TokenKind = SHELL_KEYWORDS.has(word)
        ? "keyword"
        : SHELL_BUILTINS.has(word)
          ? "builtin"
          : "text";
      push(kind, word);
      i = j;
      continue;
    }

    // Numbers.
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j += 1;
      push("number", src.slice(i, j));
      i = j;
      continue;
    }

    // Operators.
    if ("|&;<>(){}!".includes(ch)) {
      const two = src.slice(i, i + 2);
      if (["&&", "||", ">>", "<<", ";;", "&>"].includes(two)) {
        push("operator", two);
        i += 2;
        continue;
      }
      push("operator", ch);
      i += 1;
      continue;
    }

    push("text", ch);
    i += 1;
  }

  return out;
}

function tokenizePython(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  const push = (kind: TokenKind, text: string) => {
    if (text) out.push({ kind, text });
  };

  while (i < src.length) {
    const ch = src[i];

    if (ch === "#") {
      let j = src.indexOf("\n", i);
      if (j === -1) j = src.length;
      push("comment", src.slice(i, j));
      i = j;
      continue;
    }

    // Triple-quoted strings first, then the usual quoted ones.
    if (src.startsWith('"""', i) || src.startsWith("'''", i)) {
      const quote = src.slice(i, i + 3);
      const j = src.indexOf(quote, i + 3);
      const end = j === -1 ? src.length : j + 3;
      push("string", src.slice(i, end));
      i = end;
      continue;
    }

    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < src.length) {
        if (src[j] === "\\") { j += 2; continue; }
        if (src[j] === ch) { j += 1; break; }
        j += 1;
      }
      push("string", src.slice(i, j));
      i = j;
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j += 1;
      const word = src.slice(i, j);
      const kind: TokenKind = PY_KEYWORDS.has(word)
        ? "keyword"
        : PY_BUILTINS.has(word)
          ? "builtin"
          : "text";
      push(kind, word);
      i = j;
      continue;
    }

    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9._xXa-fA-F]/.test(src[j])) j += 1;
      push("number", src.slice(i, j));
      i = j;
      continue;
    }

    if ("+-*/%=<>!&|^~:;,.()[]{}".includes(ch)) {
      push("operator", ch);
      i += 1;
      continue;
    }

    push("text", ch);
    i += 1;
  }

  return out;
}

/** Split `code` into classified tokens for the given language. */
export function tokenize(code: string, lang: CodeLang): Token[] {
  return lang === "python" ? tokenizePython(code) : tokenizeShell(code);
}
