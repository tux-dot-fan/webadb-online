import type { Metadata } from "next";

import { THEME_BOOT_SCRIPT } from "@/components/SiteScripts";
import "@/app/globals.css";
import "@/app/legal.css";

const SITE_URL = "https://webadb.online";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "WebADB",
    template: "%s · WebADB",
  },
  description:
    "Information about WebADB Online: the browser-based Android debugging tool, its policies, and how to contact the project.",
  robots: {
    index: true,
    follow: true,
  },
};

export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="legal-body">
        <header className="legal-header">
          <a className="legal-brand" href="/">
            <span className="legal-brand-mark" aria-hidden="true">
              W
            </span>
            <span>WebADB</span>
          </a>
          <nav className="legal-nav" aria-label="Site">
            <a href="/">App</a>
            <a href="/tools/">Tools</a>
            <a href="/blog/">Blog</a>
            <a href="/about/">About</a>
            <a href="/contact/">Contact</a>
          </nav>
        </header>

        <main className="legal-main">{children}</main>

        <footer className="legal-footer">
          <span>© {new Date().getFullYear()} WebADB Online</span>
          <nav className="legal-links" aria-label="Legal">
            <a href="/privacy/">Privacy</a>
            <a href="/terms/">Terms</a>
            <a href="/cookies/">Cookies</a>
            <a href="/about/">About</a>
            <a href="/contact/">Contact</a>
          </nav>
        </footer>
      </body>
    </html>
  );
}
