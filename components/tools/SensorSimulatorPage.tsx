/**
 * The body of the sensor simulator.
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

import { SensorSimulator } from "@/components/tools/SensorSimulator";
import { interpolate, type ToolsMessages } from "@/lib/tools/messages";
import { howToJsonLd } from "@/lib/tools/howto";
import { TOOLS,
  TOOL_LOCALES,
} from "@/lib/tools/registry";
import type { Locale } from "@/lib/i18n/locales";
import { localeOgCode } from "@/lib/i18n/locales";
import { RelatedTools } from "@/components/tools/RelatedTools";

const SITE_URL = "https://webadb.online";
const TOOL_ID = "sensor-simulator";

function localePath(locale: Locale, toolId: string): string {
  const tool = TOOLS.find((t) => t.id === toolId);
  if (!tool) return "/tools/";
  return locale === "en"
    ? tool.path
    : tool.path.replace("/tools/", `/tools/${locale}/`);
}

export interface SensorSimulatorPageProps {
  locale: Locale;
  messages: ToolsMessages;
}

/**
 * The badge that names a risk gets its own look. A danger badge that
 * renders like every other badge is a badge nobody reads.
 */
function badgeClass(key: string): string {
  if (key === "danger") return "tk-badge tk-badge-danger";
  if (key === "caution") return "tk-badge tk-badge-caution";
  if (key === "readOnly") return "tk-badge tk-badge-readonly";
  return "tk-badge";
}

export function sensorSimulatorMetadata(
  locale: Locale,
  messages: ToolsMessages,
): Metadata {
  const tool = TOOLS.find((t) => t.id === TOOL_ID) ?? TOOLS[0];
  const canonical = localePath(locale, tool.id);
  const others = TOOL_LOCALES.filter((l) => l !== locale);

  return {
    title: { absolute: `${messages.sensor.metaTitle} · WebADB Tools` },
    description: messages.sensor.metaDescription,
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
      title: `${messages.sensor.metaTitle} · WebADB Tools`,
      description: messages.sensor.metaDescription,
      siteName: "WebADB Tools",
      images: [
        {
          // The tool's own card, in the page's own language.
          url: `/og/sensor-simulator-${locale}.jpg`,
          width: 1200,
          height: 630,
          alt: messages.sensor.metaTitle,
        },
      ],
      locale: localeOgCode(locale),
    },
    twitter: {
      card: "summary_large_image",
      title: `${messages.sensor.metaTitle} · WebADB Tools`,
      description: messages.sensor.metaDescription,
    },
  };
}

export function sensorSimulatorJsonLd(
  locale: Locale,
  messages: ToolsMessages,
): string {
  const tool = TOOLS.find((t) => t.id === TOOL_ID) ?? TOOLS[0];
  const canonical = localePath(locale, tool.id);
  return JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: messages.sensor.metaTitle,
      url: `${SITE_URL}${canonical}`,
      description: messages.sensor.metaDescription,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Android (via Chrome, Edge or Opera on desktop)",
      browserRequirements:
        "Requires WebUSB support and a USB cable. Chromium-based browsers (Chrome, Edge, Opera) on desktop.",
      sameAs: ["https://github.com/tux-dot-fan/webadb-online"],
      featureList: messages.sensor.features,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      isAccessibleForFree: true,
      inLanguage: locale,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: messages.sensor.faq.items.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
    howToJsonLd(
      messages.sensor.metaTitle,
      messages.sensor.metaDescription,
      messages.sensor.how.steps,
      `${SITE_URL}${canonical}`,
      "WebADB Tools",
    ),
    breadcrumbJsonLd(
      `${SITE_URL}/`,
      messages.common.breadcrumbHome,
      `${SITE_URL}${locale === "en" ? "/tools/" : `/tools/${locale}/`}`,
      messages.common.breadcrumbTools,
      messages.index.tools["sensor-simulator"].name,
      `${SITE_URL}${canonical}`,
    ),
  ]);
}

export function SensorSimulatorPage({ locale, messages }: SensorSimulatorPageProps) {
  const m = messages.sensor;

  return (
    <>
      <ToolBreadcrumbs
        homeHref="/"
        homeLabel={messages.common.breadcrumbHome}
        toolsHref={locale === "en" ? "/tools/" : `/tools/${locale}/`}
        toolsLabel={messages.common.breadcrumbTools}
        toolName={messages.index.tools["sensor-simulator"].name}
      />

      <section className="tk-hero">
        <span className="tk-eyebrow">WebADB Tools</span>
        <h1 className="tk-h1">{m.title}</h1>
        <p className="tk-lead">{m.lead}</p>
        <div className="tk-badges">
          {Object.entries(m.badges).map(([key, label]) => (
            <span className={badgeClass(key)} key={key}>
              <span className="tk-badge-dot" aria-hidden="true" />
              {label}
            </span>
          ))}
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

      <section className="tk-section" id="panel">
        <SensorSimulator locale={locale} messages={m} common={messages.common} />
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

      <RelatedTools locale={locale} messages={messages} toolId="sensor-simulator" />

      <section className="tk-section tk-closing">
        <h2 className="tk-h2">{m.closing.heading}</h2>
        <p className="tk-lead">{m.closing.body}</p>
        <div className="tk-hero-actions">
          <a className="tk-btn tk-btn-primary" href="#panel">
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
