"use client";

import { openConsentSettings } from "@/lib/consent";

export interface ToolsFooterProps {
  backToAppLabel: string;
  blogLabel: string;
}

export function ToolsFooter({ backToAppLabel, blogLabel }: ToolsFooterProps) {
  return (
    <footer className="tk-footer tk-footer-site">
      <a href="/">{backToAppLabel}</a>
      <a href="/blog/">{blogLabel}</a>
      <span className="tk-footer-spacer" />
      <nav className="tk-legal-links" aria-label="Legal">
        <a href="/privacy/">Privacy</a>
        <a href="/terms/">Terms</a>
        <a href="/about/">About</a>
        <a href="/contact/">Contact</a>
        <button type="button" onClick={openConsentSettings}>
          Cookie settings
        </button>
      </nav>
    </footer>
  );
}
