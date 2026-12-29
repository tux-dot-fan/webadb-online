/**
 * The body of the "export chat history, SMS and call logs" tool page.
 *
 * It is a **server component**: every word on the page is in the
 * initial HTML, in the page's own language, so a crawler indexes the
 * real content rather than an empty shell. The only interactive part is
 * the exporter, which is a client component mounted further down.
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

import { MessageExporter } from "@/components/tools/MessageExporter";
import { interpolate, type ToolsMessages } from "@/lib/tools/messages";
import { howToJsonLd } from "@/lib/tools/howto";
import { TOOLS,
  TOOL_LOCALES,
} from "@/lib/tools/registry";
import type { Locale } from "@/lib/i18n/locales";
import { localeOgCode } from "@/lib/i18n/locales";
import { RelatedTools } from "@/components/tools/RelatedTools";

const SITE_URL = "https://webadb.online";

/** The id of this tool in the registry. */
const TOOL_ID = "export-messages";

/** The URL of this page in another locale. */
function localePath(locale: Locale, toolId: string): string {
  const tool = TOOLS.find((t) => t.id === toolId);
  if (!tool) return "/tools/";
  return locale === "en"
    ? tool.path
    : tool.path.replace("/tools/", `/tools/${locale}/`);
}

export interface ExportToolPageProps {
  locale: Locale;
  messages: ToolsMessages;
}

/**
 * The metadata for the tool page in one locale.
 *
 * Every locale gets its own canonical URL and its own hreflang
 * alternates, so a search engine knows which document serves which
 * language and which one is the fallback for everything else.
 */
export function exportToolMetadata(
  locale: Locale,
  messages: ToolsMessages,
): Metadata {
  const tool = TOOLS.find((t) => t.id === TOOL_ID) ?? TOOLS[0];
  const canonical = localePath(locale, tool.id);
  const others = TOOL_LOCALES.filter((l) => l !== locale);

  return {
    // `absolute` so the title never picks up the layout's
    // "%s · WebADB Tools" template a second time.
    title: { absolute: `${messages.export.metaTitle} · WebADB Tools` },
    description: messages.export.metaDescription,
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
      title: `${messages.export.metaTitle} · WebADB Tools`,
      description: messages.export.metaDescription,
      siteName: "WebADB Tools",
      images: [
        {
          // The tool's own card, in the page's own language.
          url: `/og/export-messages-${locale}.jpg`,
          width: 1200,
          height: 630,
          alt: messages.export.metaTitle,
        },
      ],
      locale: localeOgCode(locale),
    },
    twitter: {
      card: "summary_large_image",
      title: `${messages.export.metaTitle} · WebADB Tools`,
      description: messages.export.metaDescription,
    },
  };
}

/** The JSON-LD for the page: a WebApplication plus the FAQ. */
export function exportToolJsonLd(
  locale: Locale,
  messages: ToolsMessages,
): string {
  const tool = TOOLS.find((t) => t.id === TOOL_ID) ?? TOOLS[0];
  const canonical = localePath(locale, tool.id);
  const faq = {
    "@type": "FAQPage",
    mainEntity: messages.export.faq.items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
  const app = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: messages.export.metaTitle,
    url: `${SITE_URL}${canonical}`,
    description: messages.export.metaDescription,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Android (via Chrome, Edge or Opera on desktop)",
    browserRequirements:
      "Requires WebUSB support and a USB cable. Chromium-based browsers (Chrome, Edge, Opera) on desktop.",
    sameAs: ["https://github.com/tux-dot-fan/webadb-online"],
    featureList: messages.export.features,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    isAccessibleForFree: true,
    inLanguage: locale,
  };
  return JSON.stringify([app, faq,
    howToJsonLd(
      messages.export.metaTitle,
      messages.export.metaDescription,
      messages.export.how.steps,
      `${SITE_URL}${canonical}`,
      "WebADB Tools",
    ),
    breadcrumbJsonLd(
      `${SITE_URL}/`,
      messages.common.breadcrumbHome,
      `${SITE_URL}${locale === "en" ? "/tools/" : `/tools/${locale}/`}`,
      messages.common.breadcrumbTools,
      messages.index.tools["export-messages"].name,
      `${SITE_URL}${canonical}`,
    ),
  ]);
}

export function ExportToolPage({ locale, messages }: ExportToolPageProps) {
  const m = messages.export;

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <ToolBreadcrumbs
        homeHref="/"
        homeLabel={messages.common.breadcrumbHome}
        toolsHref={locale === "en" ? "/tools/" : `/tools/${locale}/`}
        toolsLabel={messages.common.breadcrumbTools}
        toolName={messages.index.tools["export-messages"].name}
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
            {m.badges.localOnly}
          </span>
          <span className="tk-badge">
            <span className="tk-badge-dot" aria-hidden="true" />
            {m.badges.noInstall}
          </span>
          <span className="tk-badge">
            <span className="tk-badge-dot" aria-hidden="true" />
            {m.badges.reversible}
          </span>
        </div>
        <div className="tk-hero-actions">
          <a className="tk-btn tk-btn-primary" href="#export">
            {m.closing.primary}
          </a>
          <a className="tk-btn" href="#limits">
            {m.closing.secondary}
          </a>
        </div>
        <ul className="tk-hero-features">
          {m.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </section>

      <section className="tk-section" id="export">
        <MessageExporter locale={locale} messages={m} />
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

      {/* ── The exporter ─────────────────────────────────────────────── */}

      {/* ── What it can and cannot do ────────────────────────────────── */}
      <section className="tk-section" id="limits">
        <div className="tk-section-head">
          <h2 className="tk-h2">{m.limits.heading}</h2>
          <p className="tk-lead">{m.limits.lead}</p>
        </div>
        <div className="tk-ops">
          {m.limits.items.map((item) => (
            <div className="tk-op" key={item.title}>
              <div className="tk-op-head">
                <h3 className="tk-h3">{item.title}</h3>
              </div>
              <p className="tk-body">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────── */}
      <section className="tk-section">
        <div className="tk-section-head">
          <h2 className="tk-h2">{m.faq.heading}</h2>
          <p className="tk-lead">{m.faq.lead}</p>
        </div>
        <div className="tk-faq">
          {m.faq.items.map((item) => (
            <details className="tk-faq-item" key={item.q}>
              <summary>{item.q}</summary>
              <p className="tk-body">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ── Closing ──────────────────────────────────────────────────── */}
      <RelatedTools locale={locale} messages={messages} toolId="export-messages" />

      <section className="tk-section tk-closing">
        <h2 className="tk-h2">{m.closing.heading}</h2>
        <p className="tk-lead">{m.closing.body}</p>
        <div className="tk-hero-actions">
          <a className="tk-btn tk-btn-primary" href="#export">
            {m.closing.primary}
          </a>
          <a className="tk-btn" href="/tools/">
            {m.closing.secondary}
          </a>
        </div>
      </section>
    </>
  );
}
