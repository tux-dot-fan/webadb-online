/**
 * The body of the device property lab.
 *
 * A server component: every word is in the initial HTML, in the page's
 * own language. The danger notice is part of that markup, so it cannot
 * be scrolled past or dismissed.
 */

import type { Metadata } from "next";

import {
  ToolBreadcrumbs,
  breadcrumbJsonLd,
} from "@/components/tools/ToolBreadcrumbs";

import { ApkAnalyzer } from "@/components/tools/ApkAnalyzer";
import { interpolate, type ToolsMessages } from "@/lib/tools/messages";
import { howToJsonLd } from "@/lib/tools/howto";
import { TOOLS,
  TOOL_LOCALES,
} from "@/lib/tools/registry";
import type { Locale } from "@/lib/i18n/locales";
import { localeOgCode } from "@/lib/i18n/locales";
import { RelatedTools } from "@/components/tools/RelatedTools";

const SITE_URL = "https://webadb.online";
const TOOL_ID = "apk-analyzer";

function localePath(locale: Locale, toolId: string): string {
  const tool = TOOLS.find((t) => t.id === toolId);
  if (!tool) return "/tools/";
  return locale === "en"
    ? tool.path
    : tool.path.replace("/tools/", `/tools/${locale}/`);
}

export interface ApkAnalyzerPageProps {
  locale: Locale;
  messages: ToolsMessages;
}

export function apkAnalyzerMetadata(
  locale: Locale,
  messages: ToolsMessages,
): Metadata {
  const tool = TOOLS.find((t) => t.id === TOOL_ID) ?? TOOLS[0];
  const canonical = localePath(locale, tool.id);
  const others = TOOL_LOCALES.filter((l) => l !== locale);

  return {
    title: { absolute: `${messages.apk.metaTitle} · WebADB Tools` },
    description: messages.apk.metaDescription,
    alternates: {
      canonical,
      languages: {
        ...Object.fromEntries(others.map((l) => [l, localePath(l, tool.id)])),
        [locale]: canonical,
        "x-default": localePath("en", tool.id),
      },
    },
    openGraph: {
      type: "website",
      url: canonical,
      title: `${messages.apk.metaTitle} · WebADB Tools`,
      description: messages.apk.metaDescription,
      siteName: "WebADB Tools",
      images: [
        {
          // The tool's own card, in the page's own language.
          url: `/og/apk-analyzer-${locale}.jpg`,
          width: 1200,
          height: 630,
          alt: messages.apk.metaTitle,
        },
      ],
      locale: localeOgCode(locale),
    },
    twitter: {
      card: "summary_large_image",
      title: `${messages.apk.metaTitle} · WebADB Tools`,
      description: messages.apk.metaDescription,
    },
  };
}

export function apkAnalyzerJsonLd(
  locale: Locale,
  messages: ToolsMessages,
): string {
  const tool = TOOLS.find((t) => t.id === TOOL_ID) ?? TOOLS[0];
  const canonical = localePath(locale, tool.id);
  return JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: messages.apk.metaTitle,
      url: `${SITE_URL}${canonical}`,
      description: messages.apk.metaDescription,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Android (via Chrome, Edge or Opera on desktop)",
      browserRequirements:
        "Requires WebUSB support and a USB cable. Chromium-based browsers (Chrome, Edge, Opera) on desktop.",
      sameAs: ["https://github.com/tux-dot-fan/webadb-online"],
      featureList: messages.apk.features,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      isAccessibleForFree: true,
      inLanguage: locale,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: messages.apk.faq.items.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
    howToJsonLd(
      messages.apk.metaTitle,
      messages.apk.metaDescription,
      messages.apk.how.steps,
      `${SITE_URL}${canonical}`,
      "WebADB Tools",
    ),
    breadcrumbJsonLd(
      `${SITE_URL}/`,
      messages.common.breadcrumbHome,
      `${SITE_URL}${locale === "en" ? "/tools/" : `/tools/${locale}/`}`,
      messages.common.breadcrumbTools,
      messages.index.tools["apk-analyzer"].name,
      `${SITE_URL}${canonical}`,
    ),

  ]);
}

export function ApkAnalyzerPage({ locale, messages }: ApkAnalyzerPageProps) {
  const m = messages.apk;

  return (
    <>
      <ToolBreadcrumbs
        homeHref="/"
        homeLabel={messages.common.breadcrumbHome}
        toolsHref={locale === "en" ? "/tools/" : `/tools/${locale}/`}
        toolsLabel={messages.common.breadcrumbTools}
        toolName={messages.index.tools["apk-analyzer"].name}
      />

      <section className="tk-hero">
        <span className="tk-eyebrow">WebADB Tools</span>
        <h1 className="tk-h1">{m.title}</h1>
        <p className="tk-lead">{m.lead}</p>
        <div className="tk-badges">
          <span className="tk-badge tk-badge-danger">
            <span className="tk-badge-dot" aria-hidden="true" />
            {m.badges.safe}
          </span>
          <span className="tk-badge">
            <span className="tk-badge-dot" aria-hidden="true" />
            {m.badges.offline}
          </span>
          <span className="tk-badge">
            <span className="tk-badge-dot" aria-hidden="true" />
            {m.badges.local}
          </span>
        </div>
        <ul className="tk-hero-features">
          {m.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </section>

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
        <ApkAnalyzer messages={m} />
      </section>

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


      <section className="tk-section">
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

      <RelatedTools locale={locale} messages={messages} toolId="apk-analyzer" />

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
        <span hidden>{interpolate("{n}", { n: "1" })}</span>
      </section>
    </>
  );
}
