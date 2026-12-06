"use client";

import { Fragment, type ReactNode } from "react";

import { useI18n } from "@/lib/i18n/provider";

export interface TransProps {
  /**
   * The message key.
   *
   * The English source text is the key, so `<Trans id="Cancel" />` is
   * already valid English and only the translated locales need a
   * table entry.
   */
  id: string;
  /**
   * Values for the `{0}`, `{1}` … placeholders.
   *
   * Unlike `t()`, these may be React nodes, which is what makes it
   * possible to translate a sentence that contains inline markup:
   *
   *   <Trans id="Pick a {0} from your computer." values={{ 0: <code>.apk</code> }} />
   */
  values?: Record<string, ReactNode>;
}

/**
 * Translate a sentence that contains inline markup.
 *
 * The template is split on `{name}` placeholders and the values are
 * interleaved as React nodes, so a translation is free to move the
 * placeholder around or drop it entirely.
 */
export function Trans({ id, values }: TransProps) {
  const { t } = useI18n();
  const template = t(id);

  if (!values) return template;

  // Split the template on `{name}` and interleave the values.
  const parts: ReactNode[] = [];
  const re = /\{(\w+)\}/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let keyIndex = 0;

  while ((match = re.exec(template)) !== null) {
    if (match.index > last) {
      parts.push(template.slice(last, match.index));
    }
    const name = match[1];
    parts.push(
      Object.prototype.hasOwnProperty.call(values, name)
        ? values[name]
        : match[0],
    );
    last = match.index + match[0].length;
    keyIndex++;
  }
  if (last < template.length) {
    parts.push(template.slice(last));
  }
  void keyIndex;

  return <Fragment>{parts}</Fragment>;
}
