"use client";

/**
 * The tools section's shell: a navigation column on the left, the
 * page itself on the right.
 *
 * Why a shell
 * -----------
 * The section is going to grow a lot — every tool is a full page with
 * its own hero, its own explainer and its own interactive panel. Left
 * as separate pages, that means a visitor who wants the third tool has
 * to know it exists, and the only way to find out is the tools index.
 *
 * A permanent navigation column solves that: the list of tools is
 * always on screen, so a new tool becomes visible the moment it is
 * added, and moving between tools does not involve going back to a
 * menu.
 *
 * The layout
 * ----------
 * The left column is a sticky rail on a wide screen, and a horizontal
 * strip of chips on a narrow one — the same content, arranged for the
 * space available. The right column is whatever page the route
 * produced, so each tool keeps its own URL, its own `<title>`, its own
 * metadata and its own JSON-LD: the shell is a frame around
 * indexable documents, not a single-page app with one address.
 *
 * The navigation is real links
 * ----------------------------
 * The language switcher in the chrome is real links for the same
 * reason: a crawler has to see every language as its own document.
 * Switching tools uses real links too, so a tool's URL can be shared,
 * bookmarked and indexed.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { Locale } from "@/lib/i18n/locales";
import {
  TOOLS,
  localizedToolPath,
  toolIdFromPath,
} from "@/lib/tools/registry";
import type { ToolsMessages } from "@/lib/tools/messages";
import { ToolIcon } from "@/components/tools/ToolIcon";

export interface ToolsShellProps {
  /** The locale this page is rendered in. */
  locale: Locale;
  /** The message catalogue for the locale. */
  messages: ToolsMessages;
  /** The page content. */
  children: React.ReactNode;
}

export function ToolsShell({ locale, messages, children }: ToolsShellProps) {
  const pathname = usePathname();
  const activeId = toolIdFromPath(pathname, locale);

  const items = TOOLS.map((tool) => {
    const copy = messages.index.tools[tool.id];
    return {
      id: tool.id,
      href: localizedToolPath(tool.path, locale),
      label: copy?.short ?? copy?.name ?? tool.id,
      risk: tool.risk,
      active: tool.id === activeId,
    };
  });

  return (
    <div className="tk-shell">
      {/* ── The navigation column ─────────────────────────────────── */}
      <nav className="tk-nav" aria-label={messages.index.navHeading}>
        <div className="tk-nav-head">
          <h2 className="tk-nav-heading">{messages.index.navHeading}</h2>
          <span className="tk-nav-count" aria-hidden="true">
            {String(TOOLS.length).padStart(2, "0")}
          </span>
        </div>
        <ul className="tk-nav-list">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className={`tk-nav-item${item.active ? " is-active" : ""}`}
                aria-current={item.active ? "page" : undefined}
              >
                <span className="tk-nav-icon" aria-hidden="true">
                  <ToolIcon id={item.id} />
                </span>
                <span className="tk-nav-label">{item.label}</span>
                {item.risk !== "safe" && (
                  <span
                    className={`tk-nav-risk tk-risk-${item.risk}`}
                    aria-hidden="true"
                    title={messages.common.risk[item.risk]}
                  />
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* ── The page ─────────────────────────────────────────────── */}
      <div className="tk-shell-content">{children}</div>
    </div>
  );
}
