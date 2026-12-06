/**
 * Pure translation lookup.
 *
 * Kept free of React so it can be used from plain modules (the app
 * registry, event handlers, non-component helpers) as well as from
 * components via `useI18n()`.
 *
 * Lookup order: requested locale -> English -> the key itself.
 * The final fallback means a missing translation degrades to readable
 * English instead of blanking the UI; `lib/i18n/i18n.test.ts` asserts
 * that every `t("...")` call site actually resolves to a real key.
 */

/** Values interpolated into `{placeholder}` slots in a message. */
export type Vars = Record<string, string | number>;

/** A locale's message table: key -> template. */
export type MessageTable = Record<string, string>;

/**
 * Replace `{name}` placeholders with the matching value.
 *
 * A `{name?}` placeholder is *optional*: it carries something a
 * language may not need — an English plural suffix, for example. If the
 * value is missing the slot disappears entirely instead of leaving
 * `{name?}` in the UI.
 *
 * Unknown required placeholders are left untouched so a missing value
 * shows up as `{name}` in the UI rather than as "undefined".
 */
export function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)(\??)\}/g, (match, name: string, opt: string) => {
    if (name in vars) return String(vars[name]);
    // An optional slot that has no value disappears.
    if (opt === "?") return "";
    return match;
  });
}

/**
 * Look up `key` in `table`, falling back to English and finally to the
 * key itself.
 */
export function lookup(
  table: MessageTable | undefined,
  fallback: MessageTable,
  key: string,
): string {
  return table?.[key] ?? fallback[key] ?? key;
}
