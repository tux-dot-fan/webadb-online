import type { Metadata, Viewport } from "next";

import { SiteScripts } from "@/components/SiteScripts";
import "@/app/tools.css";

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
 * The tools section's own root layout.
 *
 * It is separate from the app's root layout on purpose: the tools are
 * a standalone mini-site with their own URLs, their own chrome and
 * their own stylesheet. Sharing the app's layout would drag the Dock
 * and the window manager into every tools page.
 *
 * The page supplies the chrome, because only the page knows which
 * tool is being rendered — and the language switcher needs that to
 * build the sibling URLs for the other languages.
 */
export default function ToolsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-locale="en">
      <head>
        <SiteScripts />
      </head>
      <body className="tk-root">
        <main className="tk-main">{children}</main>
      </body>
    </html>
  );
}
