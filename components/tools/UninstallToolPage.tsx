/**
 * The body of the "uninstall preinstalled apps" tool page.
 *
 * It is a **server component**: every word on the page is in the
 * initial HTML, in the page's own language, so a crawler indexes the
 * real content rather than an empty shell. The only interactive part
 * is the scanner, which is a client component mounted further down.
 *
 * The component takes the locale as a prop rather than reading it from
 * a client-side store, because the tools section's language lives in
 * the URL — one URL, one language, one document.
 */

import type { Metadata } from "next";

import {
  ToolBreadcrumbs,
  breadcrumbJsonLd,
} from "@/components/tools/ToolBreadcrumbs";

import { PackageCatalog } from "@/components/tools/PackageCatalog";
import { PackageScanner } from "@/components/tools/PackageScanner";
import { CATALOG, TIER_ORDER, type PackageTier } from "@/lib/tools/catalog";
import { noteFor } from "@/lib/tools/notes";
import { interpolate, type ToolsMessages } from "@/lib/tools/messages";
import { howToJsonLd } from "@/lib/tools/howto";
import { TOOLS,
  TOOL_LOCALES,
} from "@/lib/tools/registry";
import type { Locale } from "@/lib/i18n/locales";
import { localeOgCode } from "@/lib/i18n/locales";
import { RelatedTools } from "@/components/tools/RelatedTools";

const SITE_URL = "https://webadb.online";

/** The URL of this page in another locale. */
function localePath(locale: Locale, toolId: string): string {
  const tool = TOOLS.find((t) => t.id === toolId);
  if (!tool) return "/tools/";
  return locale === "en"
    ? tool.path
    : tool.path.replace("/tools/", `/tools/${locale}/`);
}

export interface UninstallToolPageProps {
  locale: Locale;
  messages: ToolsMessages;
  /** The tier badge labels, derived from the tier explainer. */
  tierLabels: Record<PackageTier, string>;
}

/**
 * The metadata for the tool page in one locale.
 *
 * Every locale gets its own canonical URL and its own hreflang
 * alternates, so a search engine knows which document serves which
 * language and which one is the fallback for everything else.
 */
export function uninstallToolMetadata(
  locale: Locale,
  messages: ToolsMessages,
): Metadata {
  const tool = TOOLS[0];
  const canonical = localePath(locale, tool.id);
  const others = TOOL_LOCALES.filter((l) => l !== locale);

  return {
    // `absolute` so the title never picks up the layout's
    // "%s · WebADB Tools" template a second time.
    title: { absolute: `${messages.uninstall.metaTitle} · WebADB Tools` },
    description: messages.uninstall.metaDescription,
    alternates: {
      canonical,
      languages: {
        ...Object.fromEntries(
          others.map((l) => [
            l,
            localePath(l, tool.id),
          ]),
        ),
        [locale]: canonical,
        "x-default": localePath("en", tool.id),
      },
    },
    openGraph: {
      type: "website",
      url: canonical,
      title: `${messages.uninstall.metaTitle} · WebADB Tools`,
      description: messages.uninstall.metaDescription,
      siteName: "WebADB Tools",
      images: [
        {
          // The tool's own card, in the page's own language.
          url: `/og/uninstall-preinstalled-apps-${locale}.jpg`,
          width: 1200,
          height: 630,
          alt: messages.uninstall.metaTitle,
        },
      ],
      locale: localeOgCode(locale),
    },
    twitter: {
      card: "summary_large_image",
      title: `${messages.uninstall.metaTitle} · WebADB Tools`,
      description: messages.uninstall.metaDescription,
    },
  };
}

/** The JSON-LD for the page: a WebApplication plus the FAQ. */
export function uninstallToolJsonLd(
  locale: Locale,
  messages: ToolsMessages,
): string {
  const tool = TOOLS[0];
  const canonical = localePath(locale, tool.id);
  const faq = {
    "@type": "FAQPage",
    mainEntity: messages.uninstall.faq.items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
  const app = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: messages.uninstall.metaTitle,
    url: `${SITE_URL}${canonical}`,
    description: messages.uninstall.metaDescription,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Android (via Chrome, Edge or Opera on desktop)",
    browserRequirements:
      "Requires WebUSB support and a USB cable. Chromium-based browsers (Chrome, Edge, Opera) on desktop.",
    sameAs: ["https://github.com/tux-dot-fan/webadb-online"],
    featureList: messages.uninstall.features,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    isAccessibleForFree: true,
    inLanguage: locale,
  };
  return JSON.stringify([app, faq,
    howToJsonLd(
      messages.uninstall.metaTitle,
      messages.uninstall.metaDescription,
      messages.uninstall.how.steps,
      `${SITE_URL}${canonical}`,
      "WebADB Tools",
    ),
    breadcrumbJsonLd(
      `${SITE_URL}/`,
      messages.common.breadcrumbHome,
      `${SITE_URL}${locale === "en" ? "/tools/" : `/tools/${locale}/`}`,
      messages.common.breadcrumbTools,
      messages.index.tools["uninstall-preinstalled-apps"].name,
      `${SITE_URL}${canonical}`,
    ),
  ]);
}

export function UninstallToolPage({
  locale,
  messages,
  tierLabels,
}: UninstallToolPageProps) {
  const m = messages.uninstall;
  const neverEntries = CATALOG.filter((e) => e.tier === "never");

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <ToolBreadcrumbs
        homeHref="/"
        homeLabel={messages.common.breadcrumbHome}
        toolsHref={locale === "en" ? "/tools/" : `/tools/${locale}/`}
        toolsLabel={messages.common.breadcrumbTools}
        toolName={messages.index.tools["uninstall-preinstalled-apps"].name}
      />

      <section className="tk-hero">
        <span className="tk-eyebrow">WebADB Tools</span>
        <h1 className="tk-h1">{m.title}</h1>
        <p className="tk-lead">{m.lead}</p>
        <p className="tk-lead" style={{ fontWeight: 550, color: "var(--tk-text)" }}>
          {m.promise}
        </p>
        <div className="tk-badges">
          <span className="tk-badge">
            <span className="tk-badge-dot" aria-hidden="true" />
            {m.badges.noRoot}
          </span>
          <span className="tk-badge">
            <span className="tk-badge-dot" aria-hidden="true" />
            {m.badges.reversible}
          </span>
          <span className="tk-badge">
            <span className="tk-badge-dot" aria-hidden="true" />
            {m.badges.noInstall}
          </span>
          <span className="tk-badge">
            <span className="tk-badge-dot" aria-hidden="true" />
            {m.badges.onDevice}
          </span>
        </div>
        <div className="tk-hero-actions">
          <a className="tk-btn tk-btn-primary" href="#scan">
            {m.closing.primary}
          </a>
          <a className="tk-btn" href="#catalog">
            {m.closing.secondary}
          </a>
        </div>
        <ul className="tk-hero-features">
          {m.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </section>

      <section className="tk-section" id="scan">
        <PackageScanner
          locale={locale}
          messages={m.scanner}
          tierLabels={tierLabels}
        />
      </section>

      {/* ── How it works ─────────────────────────────────────────────── */}
      <section className="tk-section">
        <div className="tk-section-head">
          <h2 className="tk-h2">{m.how.heading}</h2>
          <p className="tk-lead">{m.how.lead}</p>
        </div>
        <div className="tk-steps">
          {m.how.steps.map((step) => (
            <div className="tk-step" key={step.title}>
              <div className="tk-step-num" aria-hidden="true" />
              <h3 className="tk-h3">{step.title}</h3>
              <p className="tk-body">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── The scanner ──────────────────────────────────────────────── */}

      {/* ── What "uninstall" actually does ───────────────────────────── */}
      <section className="tk-section">
        <div className="tk-section-head">
          <h2 className="tk-h2">{m.operations.heading}</h2>
          <p className="tk-lead">{m.operations.lead}</p>
        </div>
        <div className="tk-ops">
          {m.operations.rows.map((row) => (
            <div
              className={
                row.offered ? "tk-op" : "tk-op is-not-offered"
              }
              key={row.name}
            >
              <div className="tk-op-head">
                <h3 className="tk-h3">{row.name}</h3>
                <span
                  className={
                    row.offered
                      ? "tk-tier tk-tier-recommended"
                      : "tk-tier tk-tier-never"
                  }
                >
                  {row.offered ? m.operations.offered : m.operations.notOffered}
                </span>
              </div>
              <code className="tk-op-cmd">{row.command}</code>
              <div className="tk-op-facts">
                <div className="tk-op-fact">
                  <span className="tk-op-fact-label">
                    {m.operations.columns.effect}
                  </span>
                  <span>{row.effect}</span>
                </div>
                <div className="tk-op-fact">
                  <span className="tk-op-fact-label">
                    {m.operations.columns.reverse}
                  </span>
                  <span>{row.reverse}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <p className="tk-op-footnote">{m.operations.footnote}</p>
      </section>

      {/* ── How the tool grades each app ─────────────────────────────── */}
      <section className="tk-section">
        <div className="tk-section-head">
          <h2 className="tk-h2">{m.tiers.heading}</h2>
          <p className="tk-lead">{m.tiers.lead}</p>
        </div>
        <div className="tk-tierlist">
          {m.tiers.items.map((item, i) => (
            <div className="tk-tier-card" key={item.name}>
              <span
                className={`tk-tier tk-tier-${TIER_ORDER[i] ?? "advanced"}`}
              >
                {item.name}
              </span>
              <p className="tk-body">{item.description}</p>
              <p className="tk-consequence">{item.consequence}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── The catalogue ────────────────────────────────────────────── */}
      <section className="tk-section" id="catalog">
        <div className="tk-section-head">
          <h2 className="tk-h2">{m.catalog.heading}</h2>
          <p className="tk-lead">{m.catalog.lead}</p>
        </div>
        <PackageCatalog
          locale={locale}
          table={m.catalog.table}
          tierLabels={tierLabels}
          allTiersLabel={m.catalog.table.allTiers}
        />
      </section>

      {/* ── The never-remove list ────────────────────────────────────── */}
      <section className="tk-section">
        <div className="tk-section-head">
          <h2 className="tk-h2">{m.never.heading}</h2>
          <p className="tk-lead">{m.never.lead}</p>
        </div>
        <div className="tk-tablewrap">
          <table className="tk-table">
            <thead>
              <tr>
                <th scope="col">{m.catalog.table.app}</th>
                <th scope="col">{m.catalog.table.package}</th>
                <th scope="col">{m.catalog.table.note}</th>
              </tr>
            </thead>
            <tbody>
              {neverEntries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.label}</td>
                  <td>
                    <code>{entry.id}</code>
                  </td>
                  <td>{noteFor(locale, entry.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────────────── */}
      <section className="tk-section">
        <div className="tk-section-head">
          <h2 className="tk-h2">{m.faq.heading}</h2>
          <p className="tk-lead">{m.faq.lead}</p>
        </div>
        <div className="tk-faq">
          {m.faq.items.map((item) => (
            <div className="tk-faq-item" key={item.q}>
              <h3 className="tk-faq-q">{item.q}</h3>
              <p className="tk-faq-a">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Closing ───────────────────────────────────────────────────── */}
      <RelatedTools locale={locale} messages={messages} toolId="uninstall-preinstalled-apps" />

      <section className="tk-closing">
        <h2 className="tk-h2">{m.closing.heading}</h2>
        <p className="tk-lead">{m.closing.body}</p>
        <div className="tk-closing-actions">
          <a className="tk-btn tk-btn-primary" href="#scan">
            {m.closing.primary}
          </a>
          <a className="tk-btn" href="#catalog">
            {m.closing.secondary}
          </a>
        </div>
      </section>
    </>
  );
}
