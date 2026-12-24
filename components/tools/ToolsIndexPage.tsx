/**
 * The tools index page.
 *
 * Like the tool page, it is a server component: the list of tools and
 * their descriptions are in the initial HTML in the page's own
 * language.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { ToolsChrome } from "@/components/tools/ToolsChrome";
import { interpolate, type ToolsMessages } from "@/lib/tools/messages";
import {
  TOOLS,
  TOOL_CATEGORY_ORDER,
  localizedIndexPath,
  localizedToolPath,
} from "@/lib/tools/registry";
import type { Locale } from "@/lib/i18n/locales";

const SITE_URL = "https://webadb.online";

export function toolsIndexMetadata(
  locale: Locale,
  messages: ToolsMessages,
): Metadata {
  const canonical = localizedIndexPath(locale);
  const others = (["en", "zh-CN", "ja"] as const).filter((l) => l !== locale);
  return {
    // `absolute` so the title never picks up the layout's
    // "%s · WebADB Tools" template a second time.
    title: { absolute: messages.index.metaTitle },
    description: messages.index.metaDescription,
    alternates: {
      canonical,
      languages: {
        ...Object.fromEntries(others.map((l) => [l, localizedIndexPath(l)])),
        [locale]: canonical,
        "x-default": localizedIndexPath("en"),
      },
    },
    openGraph: {
      type: "website",
      url: canonical,
      title: messages.index.metaTitle,
      description: messages.index.metaDescription,
      siteName: "WebADB Tools",
      images: [
        { url: "/og-image.png", width: 1200, height: 630, alt: "WebADB Tools" },
      ],
      locale: locale === "en" ? "en_US" : locale === "ja" ? "ja_JP" : "zh_CN",
    },
    twitter: {
      card: "summary_large_image",
      images: ["/og-image.png"],
      title: messages.index.metaTitle,
      description: messages.index.metaDescription,
    },
  };
}

export function toolsIndexJsonLd(
  locale: Locale,
  messages: ToolsMessages,
): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: messages.index.metaTitle,
    url: `${SITE_URL}${localizedIndexPath(locale)}`,
    description: messages.index.metaDescription,
    inLanguage: locale,
    hasPart: TOOLS.map((t) => ({
      "@type": "SoftwareApplication",
      name: messages.index.tools[t.id]?.name ?? messages.index.toolName,
      url: `${SITE_URL}${localizedToolPath(t.path, locale)}`,
      description: messages.index.tools[t.id]?.summary,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Android",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    })),
  });
}

export interface ToolsIndexPageProps {
  locale: Locale;
  messages: ToolsMessages;
}

export function ToolsIndexPage({ locale, messages }: ToolsIndexPageProps) {
  const m = messages.index;
  const c = messages.common;

  return (
    <>
      <section className="tk-hero">
        <span className="tk-eyebrow">webadb.online</span>
        <h1 className="tk-h1">{m.title}</h1>
        <p className="tk-lead">{m.lead}</p>
      </section>

      <section className="tk-section">
        <div className="tk-section-head">
          <h2 className="tk-h2">{m.listHeading}</h2>
        </div>
        <div className="tk-tool-categories">
          {TOOL_CATEGORY_ORDER.map((category) => {
            const categoryTools = TOOLS.filter((tool) => tool.category === category);
            const categoryCopy = m.categories[category];
            return (
              <section className="tk-tool-category" key={category}>
                <div className="tk-tool-category-head">
                  <h3 className="tk-h3">{categoryCopy.name}</h3>
                  <p className="tk-body">{categoryCopy.summary}</p>
                </div>
                <div className="tk-tool-grid">
                  {categoryTools.map((tool) => {
                    const copy = m.tools[tool.id];
                    return (
                      <article className="tk-tool" key={tool.id}>
                        <Link
                          href={localizedToolPath(tool.path, locale)}
                          className="tk-tool-link"
                        >
                          <span className="tk-tool-top">
                            <span className="tk-tool-icon" aria-hidden="true">
                              {tool.icon}
                            </span>
                            <span className={`tk-risk tk-risk-${tool.risk}`}>
                              {messages.common.risk[tool.risk]}
                            </span>
                          </span>
                          <h4 className="tk-tool-title">
                            {copy?.name ?? m.toolName}
                          </h4>
                          <p className="tk-tool-summary">
                            {copy?.summary ?? m.toolSummary}
                          </p>
                          <span className="tk-tool-go">{m.openTool} →</span>
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </section>

      <section className="tk-section">
        <div className="tk-card-grid">
          {m.promises.map((promise) => (
            <div className="tk-card" key={promise.title}>
              <div className="tk-card-icon" aria-hidden="true">
                ●
              </div>
              <h3 className="tk-h3">{promise.title}</h3>
              <p className="tk-body">{promise.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="tk-section">
        <div className="tk-card">
          <h2 className="tk-h3">{m.moreHeading}</h2>
          <p className="tk-body">{m.moreBody}</p>
        </div>
      </section>

      <footer className="tk-footer">
        <a href="/">{c.backToApp}</a>
        <a href="/blog/">{c.blog}</a>
        <span className="tk-footer-spacer" />
        <span>{interpolate(m.toolName, {})}</span>
      </footer>
    </>
  );
}
