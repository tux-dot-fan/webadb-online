import type { Metadata, Viewport } from "next";

import { SiteScripts } from "@/components/SiteScripts";
import { ConsentManager } from "@/components/ConsentManager";
import { ToolsChrome } from "@/components/tools/ToolsChrome";
import { ToolsShell } from "@/components/tools/ToolsShell";
import { ToolsPageViewTracker } from "@/components/tools/ToolsPageViewTracker";
import { ToolsFooter } from "@/components/tools/ToolsFooter";
import { messagesFor } from "@/lib/tools/messages";
import { localizedIndexPath, TOOL_LOCALES } from "@/lib/tools/registry";
import type { Locale } from "@/lib/i18n/locales";
import "@/app/tools.css";
import "@/app/consent.css";

const SITE_URL = "https://webadb.online";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "WebADB Tools",
    template: "%s · WebADB Tools",
  },
  description:
    "Single-purpose web tools for your Android phone. Each one runs entirely in your browser, talks to your device over USB, and needs no install and no account.",
  applicationName: "WebADB Tools",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/site.webmanifest",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  category: "Developer Tools",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0e16" },
  ],
};

/**
 * The localized branch of the tools section.
 *
 * The language comes from the URL, not from a client-side store, so
 * the document itself is the right language: `<html lang>` is correct
 * in the served HTML and a crawler sees the real content. This is the
 * one deliberate difference from the main app, which switches language
 * on the client.
 */
export default async function ToolsLocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const lang = ((TOOL_LOCALES as readonly string[]).includes(locale) && locale !== "en"
    ? locale
    : "en") as Locale;
  const messages = messagesFor(lang);
  return (
    <html lang={locale} data-locale={locale}>
      <head>
        <SiteScripts />
      </head>
      <body className="tk-root">
        <ToolsPageViewTracker />
        <ToolsChrome
          locale={lang}
          languageLabel={messages.common.language}
          themeLightLabel={messages.common.themeLight}
          themeDarkLabel={messages.common.themeDark}
          rootMessages={messages.common.root}
          sectionName={messages.common.sectionName}
          backToAppLabel={messages.common.backToApp}
          blogLabel={messages.common.blog}
          toolsIndexPath={localizedIndexPath(lang)}
          appUrl="/"
          blogUrl="/blog/"
        />
        <main className="tk-main">
          <ToolsShell locale={lang} messages={messages}>
            {children}
          </ToolsShell>
        </main>
        <ToolsFooter
          backToAppLabel={messages.common.backToApp}
          blogLabel={messages.common.blog}
        />
        <ConsentManager />
      </body>
    </html>
  );
}
