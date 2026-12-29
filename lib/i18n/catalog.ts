import { en } from "@/lib/i18n/messages/en";
import { zhCN } from "@/lib/i18n/messages/zh-CN";
import { ja } from "@/lib/i18n/messages/ja";
import { ko } from "@/lib/i18n/messages/ko";
import { ru } from "@/lib/i18n/messages/ru";
import { es } from "@/lib/i18n/messages/es";
import { ptBR } from "@/lib/i18n/messages/pt-BR";
import { de } from "@/lib/i18n/messages/de";
import type { Locale } from "@/lib/i18n/locales";

/**
 * The message catalog.
 *
 * English is not stored: the English source text is the key, so a
 * missing English entry simply renders the key itself, which is already
 * correct English. Only the translated locales need a table.
 *
 * `en` is therefore an empty table and `lookup()` falls through to the
 * key. Keeping it in the map anyway means every locale has the same
 * shape, which keeps the code that reads the catalog uniform.
 */
export const CATALOGS: Record<Locale, Record<string, string>> = {
  en: {},
  "zh-CN": zhCN,
  ja,
  ko,
  ru,
  es,
  "pt-BR": ptBR,
  de,
};

/**
 * The set of known message keys.
 *
 * Derived from the English catalogue, which the extractor generates
 * from the source. Using `string & {}` keeps editor autocomplete for
 * known keys while still allowing dynamic ones (a label pulled out of a
 * data table is itself a valid key).
 */
export type MessageKey = (typeof en)[number];
export type AnyKey = MessageKey | (string & {});
