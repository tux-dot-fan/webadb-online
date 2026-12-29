/**
 * The body of the "identity editor" tool page.
 *
 * It is a **server component**: every word on the page is in the
 * initial HTML, in the page's own language. The warning at the top is
 * part of that — it is the first thing on the page, in the markup, not
 * a toast that disappears.
 *
 * The warning is deliberately the first thing after the headline. The
 * changes this tool makes are the kind that break things quietly: a
 * banking app stops working, or Google Play Services decides the phone
 * is not a real phone. A warning that has to be clicked away is a
 * warning nobody reads.
 */

import type { Metadata } from "next";

import {
  ToolBreadcrumbs,
  breadcrumbJsonLd,
} from "@/components/tools/ToolBreadcrumbs";

import { IdentityEditor } from "@/components/tools/IdentityEditor";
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
const TOOL_ID = "identity-editor";

/** The URL of this page in another locale. */
function localePath(locale: Locale, toolId: string): string {
  const tool = TOOLS.find((t) => t.id === toolId);
  if (!tool) return "/tools/";
  return locale === "en"
    ? tool.path
    : tool.path.replace("/tools/", `/tools/${locale}/`);
}

export interface IdentityToolPageProps {
  locale: Locale;
  messages: ToolsMessages;
}

/** The metadata for the tool page in one locale. */
export function identityToolMetadata(
  locale: Locale,
  messages: ToolsMessages,
): Metadata {
  const tool = TOOLS.find((t) => t.id === TOOL_ID) ?? TOOLS[0];
  const canonical = localePath(locale, tool.id);
  const others = TOOL_LOCALES.filter((l) => l !== locale);

  return {
    title: { absolute: `${messages.identity.metaTitle} · WebADB Tools` },
    description: messages.identity.metaDescription,
    alternates: {
      canonical,
      languages: {
        ...Object.fromEntries(
          others.map((l) => [l, localePath(l, tool.id)]),
        ),
        [locale]: canonical,
        "x-default": localePath("en", tool.id),
      },
    },
    openGraph: {
      type: "website",
      url: canonical,
      title: `${messages.identity.metaTitle} · WebADB Tools`,
      description: messages.identity.metaDescription,
      siteName: "WebADB Tools",
      images: [
        {
          // The tool's own card, in the page's own language.
          url: `/og/identity-editor-${locale}.jpg`,
          width: 1200,
          height: 630,
          alt: messages.identity.metaTitle,
        },
      ],
      locale: localeOgCode(locale),
    },
    twitter: {
      card: "summary_large_image",
      title: `${messages.identity.metaTitle} · WebADB Tools`,
      description: messages.identity.metaDescription,
    },
  };
}

/** The JSON-LD for the page: a WebApplication plus the FAQ. */
export function identityToolJsonLd(
  locale: Locale,
  messages: ToolsMessages,
): string {
  const tool = TOOLS.find((t) => t.id === TOOL_ID) ?? TOOLS[0];
  const canonical = localePath(locale, tool.id);
  const faq = {
    "@type": "FAQPage",
    mainEntity: messages.identity.faq.items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
  const app = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: messages.identity.metaTitle,
    url: `${SITE_URL}${canonical}`,
    description: messages.identity.metaDescription,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Android (via Chrome, Edge or Opera on desktop)",
    browserRequirements:
      "Requires WebUSB support and a USB cable. Chromium-based browsers (Chrome, Edge, Opera) on desktop.",
    sameAs: ["https://github.com/tux-dot-fan/webadb-online"],
    featureList: messages.identity.features,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    isAccessibleForFree: true,
    inLanguage: locale,
  };
  return JSON.stringify([app, faq,
    howToJsonLd(
      messages.identity.metaTitle,
      messages.identity.metaDescription,
      messages.identity.how.steps,
      `${SITE_URL}${canonical}`,
      "WebADB Tools",
    ),
    breadcrumbJsonLd(
      `${SITE_URL}/`,
      messages.common.breadcrumbHome,
      `${SITE_URL}${locale === "en" ? "/tools/" : `/tools/${locale}/`}`,
      messages.common.breadcrumbTools,
      messages.index.tools["identity-editor"].name,
      `${SITE_URL}${canonical}`,
    ),
  ]);
}

export function IdentityToolPage({ locale, messages }: IdentityToolPageProps) {
  const m = messages.identity;

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <ToolBreadcrumbs
        homeHref="/"
        homeLabel={messages.common.breadcrumbHome}
        toolsHref={locale === "en" ? "/tools/" : `/tools/${locale}/`}
        toolsLabel={messages.common.breadcrumbTools}
        toolName={messages.index.tools["identity-editor"].name}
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
            {m.badges.backup}
          </span>
          <span className="tk-badge">
            <span className="tk-badge-dot" aria-hidden="true" />
            {m.badges.verifiable}
          </span>
          <span className="tk-badge">
            <span className="tk-badge-dot" aria-hidden="true" />
            {m.badges.reversible}
          </span>
        </div>
        <ul className="tk-hero-features">
          {m.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </section>

      {/*
       * The warning. First on the page, always on the page, and in the
       * markup — not a banner the visitor has to dismiss.
       */}
      <aside className="tk-warning" role="note">
        <div className="tk-warning-head">
          <span className="tk-warning-mark" aria-hidden="true">
            !
          </span>
          <h2 className="tk-warning-title">{m.warning.heading}</h2>
        </div>
        <p className="tk-warning-body">{m.warning.body}</p>
        <ul className="tk-warning-list">
          {m.warning.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </aside>

      <section className="tk-section" id="edit">
        <IdentityEditor locale={locale} messages={m} common={messages.common} />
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

      {/* ── The editor ───────────────────────────────────────────────── */}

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
      <RelatedTools locale={locale} messages={messages} toolId="identity-editor" />

      <section className="tk-section tk-closing">
        <h2 className="tk-h2">{m.closing.heading}</h2>
        <p className="tk-lead">{m.closing.body}</p>
        <div className="tk-hero-actions">
          <a className="tk-btn tk-btn-primary" href="#edit">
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
