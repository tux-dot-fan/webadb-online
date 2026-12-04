"use client";

/**
 * A small code editor with syntax highlighting.
 *
 * The trick is the classic "highlighted backdrop" pattern: a `<pre>`
 * with the coloured tokens sits behind a `<textarea>` whose own text is
 * transparent. The user edits real text (native selection, native
 * undo, native IME) while seeing the coloured version underneath. The
 * backdrop is translated by the same amount the textarea is scrolled so
 * the two stay aligned.
 *
 * Highlighting itself lives in `lib/code-highlight.ts` — a dependency
 * free tokeniser for shell and Python.
 */

import { useEffect, useMemo, useRef } from "react";
import { detectLang, tokenize, type CodeLang } from "@/lib/code-highlight";

export interface CodeEditorProps {
  value: string;
  onChange(next: string): void;
  /** Visible rows; the box grows with the content when `autoGrow`. */
  rows?: number;
  /** Force a language instead of guessing from the shebang. */
  lang?: CodeLang;
  placeholder?: string;
  ariaLabel?: string;
  /** Small caption shown under the editor (e.g. the detected language). */
  footer?: React.ReactNode;
  id?: string;
  /** Focus the text area as soon as the editor mounts. */
  autoFocus?: boolean;
}

export function CodeEditor({
  value,
  onChange,
  rows = 10,
  lang,
  placeholder,
  ariaLabel,
  footer,
  id,
  autoFocus,
}: CodeEditorProps) {
  const preRef = useRef<HTMLPreElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const detected = useMemo(() => lang ?? detectLang(value), [lang, value]);
  const tokens = useMemo(() => tokenize(value, detected), [value, detected]);

  /**
   * The textarea's vertical scrollbar eats into its content width, so
   * the highlighted backdrop would wrap its lines at a different column
   * than the text the user actually edits. Measure the gutter and pad
   * the backdrop by the same amount to keep the two in lockstep.
   */
  useEffect(() => {
    const ta = taRef.current;
    const pre = preRef.current;
    if (!ta || !pre) return;
    const sync = () => {
      const gutter = ta.offsetWidth - ta.clientWidth;
      pre.style.paddingRight = `${12 + gutter}px`;
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(ta);
    return () => ro.disconnect();
  }, []);

  /** Keep the coloured backdrop in step with the textarea's scroll. */
  function syncScroll() {
    const pre = preRef.current;
    const ta = taRef.current;
    if (!pre || !ta) return;
    pre.scrollTop = ta.scrollTop;
    pre.scrollLeft = ta.scrollLeft;
  }

  /** Tab inserts two spaces instead of leaving the field. */
  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const ta = e.currentTarget;
    const { selectionStart, selectionEnd } = ta;
    const insert = "  ";
    const next = value.slice(0, selectionStart) + insert + value.slice(selectionEnd);
    onChange(next);
    requestAnimationFrame(() => {
      ta.selectionStart = ta.selectionEnd = selectionStart + insert.length;
    });
  }

  return (
    <div className="code-editor-wrap">
      <div className="code-editor" data-lang={detected}>
        <pre className="code-editor-pre" ref={preRef} aria-hidden="true">
          {tokens.map((t, i) => (
            <span key={i} className={`ce-tok ce-tok-${t.kind}`}>
              {t.text}
            </span>
          ))}
          {"\n"}
        </pre>
        <textarea
          id={id}
          ref={taRef}
          className="code-editor-input"
          value={value}
          rows={rows}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          onScroll={syncScroll}
          onKeyDown={onKeyDown}
        />
      </div>
      {footer && <div className="code-editor-footer">{footer}</div>}
    </div>
  );
}
