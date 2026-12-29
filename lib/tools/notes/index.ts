/**
 * Per-locale notes for the tool catalogs.
 *
 * The catalog itself (`lib/tools/catalog.ts`) is language-independent:
 * a package id, its display name and its safety tier are facts about
 * Android. Only the *explanation* — what the package does and what
 * removing it costs — needs a translation, and that is what lives here.
 *
 * The locale list mirrors the main site's (`lib/i18n/locales.ts`) so
 * the tools speak the same languages as the app and the blog, and so a
 * visitor who switched the app to Japanese gets a Japanese tool page
 * with no extra plumbing.
 */
import { NOTES as en } from "@/lib/tools/notes/en";
import { NOTES as zhCN } from "@/lib/tools/notes/zh-CN";
import { NOTES as ja } from "@/lib/tools/notes/ja";
import { NOTES as ko } from "@/lib/tools/notes/ko";
import { NOTES as ru } from "@/lib/tools/notes/ru";
import { NOTES as es } from "@/lib/tools/notes/es";
import { NOTES as ptBR } from "@/lib/tools/notes/pt-BR";
import { NOTES as de } from "@/lib/tools/notes/de";
import type { Locale } from "@/lib/i18n/locales";

export const NOTES: Record<Locale, Record<string, string>> = {
  en,
  "zh-CN": zhCN,
  ja,
  ko,
  ru,
  es,
  "pt-BR": ptBR,
  de,
};

/** The note for a package in the given locale, or an empty string. */
export function noteFor(
  locale: Locale,
  packageId: string,
): string {
  return NOTES[locale]?.[packageId] ?? "";
}
