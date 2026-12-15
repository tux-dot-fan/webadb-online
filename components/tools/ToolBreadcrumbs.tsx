import Link from "next/link";

/**
 * The breadcrumb trail for a tool page.
 *
 * Three crumbs: the site, the tools section, and the tool. It tells
 * a reader where they are in a section that is going to keep growing
 * — without it, a visitor who lands on a tool from a search has no
 * way back to the list without the browser's back button.
 *
 * It is also the machine-readable half of the same thing: the
 * `BreadcrumbList` in the page's JSON-LD tells a search engine the
 * same structure, and it is what produces the crumb trail in a
 * search result.
 *
 * The last crumb is the current page, so it is text and not a link.
 */

export interface ToolBreadcrumbsProps {
  /** The site root. */
  homeHref: string;
  /** The site root's label. */
  homeLabel: string;
  /** The tools index for this language. */
  toolsHref: string;
  /** The tools index's label. */
  toolsLabel: string;
  /** The tool's name. */
  toolName: string;
}

/** The visible trail. */
export function ToolBreadcrumbs({
  homeHref,
  homeLabel,
  toolsHref,
  toolsLabel,
  toolName,
}: ToolBreadcrumbsProps) {
  return (
    <nav className="tk-breadcrumbs" aria-label={toolsLabel}>
      <ol className="tk-breadcrumbs-list">
        <li className="tk-breadcrumbs-item">
          <Link href={homeHref}>{homeLabel}</Link>
        </li>
        <li className="tk-breadcrumbs-item">
          <Link href={toolsHref}>{toolsLabel}</Link>
        </li>
        <li className="tk-breadcrumbs-item is-current" aria-current="page">
          {toolName}
        </li>
      </ol>
    </nav>
  );
}

/**
 * The same trail, as schema.org.
 *
 * `position` counts from one, and the last crumb is the page itself.
 */
export function breadcrumbJsonLd(
  homeHref: string,
  homeLabel: string,
  toolsHref: string,
  toolsLabel: string,
  toolName: string,
  toolHref: string,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: homeLabel,
        item: homeHref,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: toolsLabel,
        item: toolsHref,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: toolName,
        item: toolHref,
      },
    ],
  };
}
