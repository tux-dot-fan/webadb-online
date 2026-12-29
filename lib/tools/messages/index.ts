/**
 * The tools section's message catalogue.
 *
 * Unlike the main app (which uses a gettext-style catalogue keyed by
 * the English source string), the tools section is a set of **separate
 * static documents per locale** — the language lives in the URL. So the
 * catalogue is a typed object per locale: the Chinese and Japanese
 * files are annotated with `ToolsMessages`, which makes a missing or
 * renamed string a compile error instead of a silently-English line.
 *
 * `lib/tools/messages.test.ts` asserts the same invariant at runtime.
 */

import { en } from "./en";
import { zhCN } from "./zh-CN";
import { ja } from "./ja";
import { ko } from "./ko";
import { ru } from "./ru";
import { es } from "./es";
import { ptBR } from "./pt-BR";
import { de } from "./de";
import type {
  BatteryMessages,
  CrashMessages,
  DbMessages,
  NetMessages,
  SensorMessages,
  ToolsMessages,
} from "./types";
import type { Locale } from "@/lib/i18n/locales";

export const TOOL_MESSAGES: Record<Locale, ToolsMessages> = {
  en,
  "zh-CN": zhCN,
  ja,
  ko,
  ru,
  es,
  "pt-BR": ptBR,
  de,
};

/** The catalogue for a locale. */
export function messagesFor(locale: Locale): ToolsMessages {
  return TOOL_MESSAGES[locale];
}

/**
 * Fill `{name}` placeholders in a message.
 *
 * The catalogue keeps the placeholders so the translation controls the
 * surrounding word order — "已选 {count} 个" puts the count in a
 * different place than "Showing {count} of {total} packages".
 */
export function interpolate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in vars ? String(vars[key]) : whole,
  );
}

export type {
  BatteryMessages,
  CrashMessages,
  DbMessages,
  NetMessages,
  SensorMessages,
  ToolsMessages,
};
