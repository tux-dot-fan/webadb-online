#!/usr/bin/env python3
"""Generate the boilerplate of a tool page: the page wrapper and the routes.

Every tool page has the same shape, so the shape is written once here
instead of by hand each time. The parts that differ — the tool id, the
message block, the component name — are the parameters.

The interactive part of the tool, `components/tools/<Component>.tsx`,
is NOT generated: that is the part worth writing by hand.

Usage:
    python3 scripts/gen-tool-page.py database-viewer DatabaseViewer db
    python3 scripts/gen-tool-page.py crash-collector CrashCollector crash
"""

import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

WRAPPER = '''/**
 * The body of the {title}.
 *
 * A server component: every word is in the initial HTML, in the page's
 * own language. The danger notice is part of that markup, so it cannot
 * be scrolled past or dismissed.
 */

import type {{ Metadata }} from "next";

import {{
  ToolBreadcrumbs,
  breadcrumbJsonLd,
}} from "@/components/tools/ToolBreadcrumbs";

import {{ {component} }} from "@/components/tools/{component}";
import {{ interpolate, type ToolsMessages }} from "@/lib/tools/messages";
import {{ TOOLS }} from "@/lib/tools/registry";
import type {{ Locale }} from "@/lib/i18n/locales";

const SITE_URL = "https://webadb.online";
const TOOL_ID = "{tool_id}";

function localePath(locale: Locale, toolId: string): string {{
  const tool = TOOLS.find((t) => t.id === toolId);
  if (!tool) return "/tools/";
  return locale === "en"
    ? tool.path
    : tool.path.replace("/tools/", `/tools/${{locale}}/`);
}}

export interface {component}PageProps {{
  locale: Locale;
  messages: ToolsMessages;
}}

/**
 * The badge that names a risk gets its own look. A danger badge that
 * renders like every other badge is a badge nobody reads.
 */
function badgeClass(key: string): string {{
  if (key === "danger") return "tk-badge tk-badge-danger";
  if (key === "caution") return "tk-badge tk-badge-caution";
  if (key === "readOnly") return "tk-badge tk-badge-readonly";
  return "tk-badge";
}}

export function {camel}Metadata(
  locale: Locale,
  messages: ToolsMessages,
): Metadata {{
  const tool = TOOLS.find((t) => t.id === TOOL_ID) ?? TOOLS[0];
  const canonical = localePath(locale, tool.id);
  const others = (["en", "zh-CN", "ja"] as const).filter((l) => l !== locale);

  return {{
    title: {{ absolute: `${{messages.{block}.metaTitle}} · WebADB Tools` }},
    description: messages.{block}.metaDescription,
    alternates: {{
      canonical,
      languages: {{
        ...Object.fromEntries(others.map((l) => [l, localePath(l, tool.id)])),
        [locale]: canonical,
        "x-default": localePath("en", tool.id),
      }},
    }},
    openGraph: {{
      type: "website",
      url: canonical,
      title: `${{messages.{block}.metaTitle}} · WebADB Tools`,
      description: messages.{block}.metaDescription,
      siteName: "WebADB Tools",
      images: [
        {{
          // The tool's own card, in the page's own language.
          url: `/og/{tool_id}-${{locale}}.jpg`,
          width: 1200,
          height: 630,
          alt: messages.{block}.metaTitle,
        }},
      ],
      locale: locale === "en" ? "en_US" : locale === "ja" ? "ja_JP" : "zh_CN",
    }},
    twitter: {{
      card: "summary_large_image",
      title: `${{messages.{block}.metaTitle}} · WebADB Tools`,
      description: messages.{block}.metaDescription,
    }},
  }};
}}

export function {camel}JsonLd(
  locale: Locale,
  messages: ToolsMessages,
): string {{
  const tool = TOOLS.find((t) => t.id === TOOL_ID) ?? TOOLS[0];
  const canonical = localePath(locale, tool.id);
  return JSON.stringify([
    {{
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: messages.{block}.metaTitle,
      url: `${{SITE_URL}}${{canonical}}`,
      description: messages.{block}.metaDescription,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Android (via Chrome, Edge or Opera on desktop)",
      browserRequirements:
        "Requires WebUSB support and a USB cable. Chromium-based browsers (Chrome, Edge, Opera) on desktop.",
      sameAs: ["https://github.com/tux-dot-fan/webadb-online"],
      featureList: messages.{block}.features,
      offers: {{ "@type": "Offer", price: "0", priceCurrency: "USD" }},
      isAccessibleForFree: true,
      inLanguage: locale,
    }},
    {{
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: messages.{block}.faq.items.map((item) => ({{
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {{ "@type": "Answer", text: item.a }},
      }})),
    }},
    breadcrumbJsonLd(
      `${{SITE_URL}}/`,
      messages.common.breadcrumbHome,
      `${{SITE_URL}}${{locale === "en" ? "/tools/" : `/tools/${{locale}}/`}}`,
      messages.common.breadcrumbTools,
      messages.index.tools["{tool_id}"].name,
      `${{SITE_URL}}${{canonical}}`,
    ),
  ]);
}}

export function {component}Page({{ locale, messages }}: {component}PageProps) {{
  const m = messages.{block};

  return (
    <>
      <ToolBreadcrumbs
        homeHref="/"
        homeLabel={{messages.common.breadcrumbHome}}
        toolsHref={{locale === "en" ? "/tools/" : `/tools/${{locale}}/`}}
        toolsLabel={{messages.common.breadcrumbTools}}
        toolName={{messages.index.tools["{tool_id}"].name}}
      />

      <section className="tk-hero">
        <span className="tk-eyebrow">WebADB Tools</span>
        <h1 className="tk-h1">{{m.title}}</h1>
        <p className="tk-lead">{{m.lead}}</p>
        <div className="tk-badges">
          {{Object.entries(m.badges).map(([key, label]) => (
            <span className={{badgeClass(key)}} key={{key}}>
              <span className="tk-badge-dot" aria-hidden="true" />
              {{label}}
            </span>
          ))}}
        </div>
        <ul className="tk-hero-features">
          {{m.features.map((feature) => (
            <li key={{feature}}>{{feature}}</li>
          ))}}
        </ul>
      </section>

      <aside className="tk-warning" role="note">
        <div className="tk-warning-head">
          <span className="tk-warning-mark" aria-hidden="true">
            !
          </span>
          <h2 className="tk-warning-title">{{m.warning.heading}}</h2>
        </div>
        <p className="tk-warning-body">{{m.warning.body}}</p>
        <ul className="tk-warning-list">
          {{m.warning.items.map((item) => (
            <li key={{item}}>{{item}}</li>
          ))}}
        </ul>
      </aside>

      <section className="tk-section" id="panel">
        <{component} locale={{locale}} messages={{m}} common={{messages.common}} />
      </section>

      <section className="tk-section">
        <div className="tk-section-head">
          <h2 className="tk-h2">{{m.how.heading}}</h2>
          <p className="tk-lead">{{m.how.lead}}</p>
        </div>
        <div className="tk-steps">
          {{m.how.steps.map((step) => (
            <div className="tk-step" key={{step.title}}>
              <div className="tk-step-num" aria-hidden="true" />
              <h3 className="tk-h3">{{step.title}}</h3>
              <p className="tk-body">{{step.body}}</p>
            </div>
          ))}}
        </div>
      </section>

      <section className="tk-section">
        <div className="tk-section-head">
          <h2 className="tk-h2">{{m.limits.heading}}</h2>
          <p className="tk-lead">{{m.limits.lead}}</p>
        </div>
        <div className="tk-ops">
          {{m.limits.items.map((item) => (
            <div className="tk-op" key={{item.title}}>
              <div className="tk-op-head">
                <h3 className="tk-h3">{{item.title}}</h3>
              </div>
              <p className="tk-body">{{item.body}}</p>
            </div>
          ))}}
        </div>
      </section>

      <section className="tk-section">
        <div className="tk-section-head">
          <h2 className="tk-h2">{{m.faq.heading}}</h2>
          <p className="tk-lead">{{m.faq.lead}}</p>
        </div>
        <div className="tk-faq">
          {{m.faq.items.map((item) => (
            <details className="tk-faq-item" key={{item.q}}>
              <summary>{{item.q}}</summary>
              <p className="tk-body">{{item.a}}</p>
            </details>
          ))}}
        </div>
      </section>

      <section className="tk-section tk-closing">
        <h2 className="tk-h2">{{m.closing.heading}}</h2>
        <p className="tk-lead">{{m.closing.body}}</p>
        <div className="tk-hero-actions">
          <a className="tk-btn tk-btn-primary" href="#panel">
            {{m.closing.primary}}
          </a>
          <a className="tk-btn" href="/tools/">
            {{m.closing.secondary}}
          </a>
        </div>
        <span hidden>{{interpolate("{{n}}", {{ n: "1" }})}}</span>
      </section>
    </>
  );
}}
'''

EN_ROUTE = '''import type { Metadata } from "next";

import {
  __COMPONENT__Page,
  __CAMEL__JsonLd,
  __CAMEL__Metadata,
} from "@/components/tools/__COMPONENT__Page";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = __CAMEL__Metadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <__COMPONENT__Page locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: __CAMEL__JsonLd("en", messages),
        }}
      />
    </>
  );
}
'''

L10N_ROUTE = '''import type { Metadata } from "next";

import {
  __COMPONENT__Page,
  __CAMEL__JsonLd,
  __CAMEL__Metadata,
} from "@/components/tools/__COMPONENT__Page";
import { messagesFor } from "@/lib/tools/messages";
import type { Locale } from "@/lib/i18n/locales";

const LOCALES: Locale[] = ["zh-CN", "ja"];

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const lang = (LOCALES.includes(locale as Locale) ? locale : "en") as Locale;
  return __CAMEL__Metadata(lang, messagesFor(lang));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const lang = (LOCALES.includes(locale as Locale) ? locale : "en") as Locale;
  const messages = messagesFor(lang);
  return (
    <>
      <__COMPONENT__Page locale={lang} messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: __CAMEL__JsonLd(lang, messages),
        }}
      />
    </>
  );
}
'''


def camel(name: str) -> str:
    return name[0].lower() + name[1:]


def main() -> None:
    if len(sys.argv) < 4:
        print(__doc__)
        sys.exit(1)
    tool_id, component, block = sys.argv[1], sys.argv[2], sys.argv[3]
    title = tool_id.replace("-", " ")

    wrapper = WRAPPER.format(
        tool_id=tool_id,
        slug=tool_id,
        block=block,
        component=component,
        camel=camel(component),
        title=title,
    )
    os.makedirs(f"{ROOT}/components/tools", exist_ok=True)
    with open(f"{ROOT}/components/tools/{component}Page.tsx", "w", encoding="utf-8") as fh:
        fh.write(wrapper)

    en_dir = f"{ROOT}/app/(tools)/tools/{tool_id}"
    os.makedirs(en_dir, exist_ok=True)
    with open(f"{en_dir}/page.tsx", "w", encoding="utf-8") as fh:
        fh.write(EN_ROUTE.replace("__COMPONENT__", component).replace("__CAMEL__", camel(component)))

    l10n_dir = f"{ROOT}/app/(tools-l10n)/tools/[locale]/{tool_id}"
    os.makedirs(l10n_dir, exist_ok=True)
    with open(f"{l10n_dir}/page.tsx", "w", encoding="utf-8") as fh:
        fh.write(L10N_ROUTE.replace("__COMPONENT__", component).replace("__CAMEL__", camel(component)))

    print(f"wrote the {tool_id} page wrapper and its two routes")


if __name__ == "__main__":
    main()
