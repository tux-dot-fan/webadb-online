/**
 * The tools registry.
 *
 * One source of truth for "which tools exist and where do they live".
 * The sitemap generator, the tools index page, the blog nav link and the
 * link test all read this file, so a tool can never be listed in the
 * sitemap but missing from the site (or vice versa).
 *
 * URL scheme
 * ----------
 * The tools section is a standalone mini-site with its own locale
 * prefixes, because its pages have to be indexable per language:
 *
 *   /tools/                                  English index
 *   /tools/uninstall-preinstalled-apps/      English tool
 *   /tools/zh-CN/                            Chinese index
 *   /tools/zh-CN/uninstall-preinstalled-apps/ Chinese tool
 *   /tools/ja/                               Japanese index
 *   /tools/ja/uninstall-preinstalled-apps/   Japanese tool
 *
 * English keeps the unprefixed path (it is the default locale and the
 * URL the blog links to); every other locale is inserted right after
 * `/tools/`. Each localized page carries `hreflang` alternates for all
 * three languages plus `x-default`, so a crawler is told exactly which
 * URL serves which language and which one is the fallback.
 *
 * This module deliberately has NO imports: it is loaded both by Next.js
 * and by plain `tsx` scripts (the sitemap generator), and `tsx` does not
 * resolve the `@/` path alias for a file that imports it.
 */

/**
 * How dangerous a tool is.
 *
 * `safe` only reads. `caution` writes to files but not to the system.
 * `danger` changes how the phone behaves — the system properties, the
 * security policy — and the pages that use it say so at the top.
 */
export type ToolRisk = "safe" | "caution" | "danger";

/** The section a tool is listed under on the tools index. */
export type ToolCategory = "mirror" | "inspect" | "tune" | "clean";

/** The order the categories are shown in. */
export const TOOL_CATEGORY_ORDER: readonly ToolCategory[] = [
  "mirror",
  "inspect",
  "tune",
  "clean",
];

export interface ToolEntry {
  /** Stable id, used in analytics events and as the React key. */
  id: string;
  /** The section of the tools index this tool belongs to. */
  category: ToolCategory;
  /** Emoji shown on the index card. */
  icon: string;
  /** Site-absolute English path, with a trailing slash. */
  path: string;
  /** How dangerous the tool is. */
  risk: ToolRisk;
  /**
   * The tools a reader of this one is likely to want next.
   *
   * The navigation column lists every tool, so nothing is hidden. But
   * a list is alphabetical and a relationship is not: somebody who
   * has just read an app's database usually wants the crash logs
   * next, and somebody who has just read the battery wants the
   * frequency lab. These are the links that carry the context.
   */
  related: readonly string[];
}

/** The tools index. */
export const TOOLS_INDEX_PATH = "/tools/";

/**
 * The locales the tools section is published in.
 *
 * Mirrors the app's locale registry (`lib/i18n/locales.ts`); the
 * registry test asserts the two never drift.
 */
export const TOOL_LOCALES = ["en", "zh-CN", "ja", "ko", "ru", "es", "pt-BR", "de"] as const;

export type ToolLocale = (typeof TOOL_LOCALES)[number];

/** Every tool page on the site, in the order they should be listed. */
export const TOOLS: readonly ToolEntry[] = [
  {
    id: "uninstall-preinstalled-apps",
    category: "clean",
    icon: "🗑",
    path: "/tools/uninstall-preinstalled-apps/",
    risk: "caution",
    related: ["apk-analyzer", "property-lab"],
  },
  {
    id: "export-messages",
    category: "clean",
    icon: "💬",
    path: "/tools/export-messages/",
    risk: "safe",
    related: ["database-viewer", "crash-collector"],
  },
  {
    id: "identity-editor",
    category: "tune",
    icon: "🏷",
    path: "/tools/identity-editor/",
    risk: "danger",
    related: ["property-lab", "apk-analyzer"],
  },
  {
    id: "property-lab",
    category: "tune",
    icon: "🛠️",
    path: "/tools/property-lab/",
    risk: "danger",
    related: ["identity-editor", "uninstall-preinstalled-apps", "crash-collector"],
  },
  {
    id: "apk-analyzer",
    category: "inspect",
    icon: "📦",
    path: "/tools/apk-analyzer/",
    risk: "safe",
    related: ["uninstall-preinstalled-apps", "crash-collector", "database-viewer", "identity-editor"],
  },
  {
    id: "frequency-lab",
    category: "tune",
    icon: "📈",
    path: "/tools/frequency-lab/",
    risk: "danger",
    related: ["network-tools", "battery-doctor", "sensor-simulator"],
  },
  {
    id: "database-viewer",
    category: "inspect",
    icon: "🗃️",
    path: "/tools/database-viewer/",
    risk: "caution",
    related: ["export-messages", "apk-analyzer"],
  },
  {
    id: "crash-collector",
    category: "inspect",
    icon: "🚨",
    path: "/tools/crash-collector/",
    risk: "safe",
    related: ["apk-analyzer", "property-lab", "export-messages", "network-tools"],
  },
  {
    id: "network-tools",
    category: "inspect",
    icon: "📡",
    path: "/tools/network-tools/",
    risk: "caution",
    related: ["crash-collector", "frequency-lab", "battery-doctor", "sensor-simulator"],
  },
  {
    id: "battery-doctor",
    category: "inspect",
    icon: "🔋",
    path: "/tools/battery-doctor/",
    risk: "caution",
    related: ["network-tools", "frequency-lab"],
  },
  {
    id: "sensor-simulator",
    category: "tune",
    icon: "🎮",
    path: "/tools/sensor-simulator/",
    risk: "caution",
    related: ["network-tools", "frequency-lab"],
  },
  {
    id: "screen-mirror",
    category: "mirror",
    icon: "📺",
    path: "/tools/screen-mirror/",
    risk: "safe",
    related: ["game-mirror", "phone-control"],
  },
  {
    id: "game-mirror",
    category: "mirror",
    icon: "🎮",
    path: "/tools/game-mirror/",
    risk: "caution",
    related: ["screen-mirror", "phone-control"],
  },
  {
    id: "phone-control",
    category: "mirror",
    icon: "🖱️",
    path: "/tools/phone-control/",
    risk: "caution",
    related: ["screen-mirror", "game-mirror"],
  },
];

/**
 * The localized path of a tool page.
 *
 * The locale segment goes right after the `/tools/` prefix, so the
 * English page keeps the short, canonical path and every other locale
 * gets its own indexable URL.
 */
export function localizedToolPath(path: string, locale: string): string {
  if (locale === "en") return path;
  return path.replace(/^\/tools\//, `/tools/${locale}/`);
}

/** The localized path of the tools index. */
export function localizedIndexPath(locale: string): string {
  return localizedToolPath(TOOLS_INDEX_PATH, locale);
}

/** Every path the tools section owns for one locale, index included. */
export function toolPathsForLocale(locale: string): string[] {
  return [localizedIndexPath(locale), ...TOOLS.map((t) => localizedToolPath(t.path, locale))];
}

/**
 * Which tool a URL belongs to.
 *
 * The navigation column has to know what is open, and the only thing it
 * has is the current path. The tool paths are `/tools/<slug>/` in
 * English and `/tools/<locale>/<slug>/` elsewhere, so the slug is
 * whatever follows the `/tools/` segment (and the locale segment, if
 * there is one).
 */
export function toolIdFromPath(pathname: string, locale: string): string | null {
  const path = pathname.replace(/\/+$/, "");
  const prefix = localizedToolPath("/tools/", locale).replace(/\/+$/, "");
  if (!path.startsWith(prefix)) return null;
  const rest = path.slice(prefix.length).replace(/^\/+/, "");
  if (!rest) return null;
  const slug = rest.split("/")[0];
  return TOOLS.find((t) => t.path === `/tools/${slug}/`)?.id ?? null;
}

/** Every path the tools section owns, all locales, index included. */
export const TOOL_PATHS: readonly string[] = TOOL_LOCALES.flatMap((locale) =>
  toolPathsForLocale(locale),
);
