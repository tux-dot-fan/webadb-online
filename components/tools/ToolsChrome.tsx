"use client";

/**
 * The tools section's chrome: a translucent top bar with the section
 * brand, the language menu and the theme toggle.
 *
 * The language menu is a set of **real links**, not a client-side
 * state change. That is the whole point of the tools section's locale
 * model: each language is its own URL and its own document, so a
 * crawler sees all three and a visitor can share the exact page they
 * are reading. A dropdown that swaps text in place would throw all of
 * that away — so the menu is a menu, and the items are links.
 *
 * The links are built from the tool registry, so a new tool and a new
 * locale need no changes here.
 */

import { usePathname } from "next/navigation";

import type { Locale } from "@/lib/i18n/locales";
import type { ToolsMessages } from "@/lib/tools/messages";
import { ThemeIconButton } from "@/components/ThemeIconButton";
import { RootModeToggle } from "@/components/tools/RootModeToggle";
import { ToolsLanguageMenu } from "@/components/tools/ToolsLanguageMenu";
import {
  localizedToolPath,
  localizedIndexPath,
  toolIdFromPath,
  TOOLS,
} from "@/lib/tools/registry";

export interface ToolsChromeProps {
  /** The locale this page is rendered in. */
  locale: Locale;
  /** Label of the language switcher (for the accessible name). */
  languageLabel: string;
  /** Tooltip for the theme toggle in light mode. */
  themeLightLabel: string;
  /** Tooltip for the theme toggle in dark mode. */
  themeDarkLabel: string;
  /** The root-mode switch's messages. */
  rootMessages: ToolsMessages["common"]["root"];
  /** The section's name, shown next to the brand mark. */
  sectionName: string;
  /** Link back to the main WebADB app. */
  backToAppLabel: string;
  /** Link to the blog. */
  blogLabel: string;
  /** The tools index in the current locale (the brand link). */
  toolsIndexPath: string;
  /** The main app's URL. */
  appUrl: string;
  /** The blog's URL. */
  blogUrl: string;
}

export function ToolsChrome({
  locale,
  languageLabel,
  themeLightLabel,
  themeDarkLabel,
  rootMessages,
  sectionName,
  backToAppLabel,
  blogLabel,
  toolsIndexPath,
  appUrl,
  blogUrl,
}: ToolsChromeProps) {
  // Which tool is open. The chrome lives in the layout, which does not
  // know what the page below it is, so the path is the only source.
  const pathname = usePathname();
  const activeId = toolIdFromPath(pathname, locale);
  const tool = TOOLS.find((t) => t.id === activeId) ?? null;

  /** The path of the current page in another locale. */
  function pathFor(next: Locale): string {
    return tool
      ? localizedToolPath(tool.path, next)
      : localizedIndexPath(next);
  }

  return (
    <header className="tk-chrome">
      <a className="tk-chrome-brand" href={toolsIndexPath}>
        <span className="tk-chrome-mark" aria-hidden="true">
          W
        </span>
        <span>{sectionName}</span>
      </a>

      <nav className="tk-chrome-nav" aria-label={sectionName}>
        <a className="tk-chrome-link" href={appUrl}>
          {backToAppLabel}
        </a>
        <a className="tk-chrome-link" href={blogUrl}>
          {blogLabel}
        </a>
      </nav>

      <span className="tk-chrome-spacer" />

      <div className="tk-chrome-actions">
        <ToolsLanguageMenu
          locale={locale}
          label={languageLabel}
          pathFor={pathFor}
        />

        {/* Root mode is a property of the session, so it sits in the
            chrome: it applies to every tool, not just the one on
            screen. */}
        <RootModeToggle messages={rootMessages} variant="compact" />

        <ThemeIconButton
          lightLabel={themeLightLabel}
          darkLabel={themeDarkLabel}
        />
      </div>
    </header>
  );
}
