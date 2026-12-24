"use client";

/**
 * The page views for the tools section.
 *
 * The tools section is a dozen separate documents, and the visitor
 * moves between them without a full page load: Next.js swaps the
 * right-hand side and the URL changes. Google Analytics counts a
 * page view per **document load**, so without this, every tool after
 * the first one is invisible to it — the section would look like one
 * page instead of a dozen.
 *
 * The first render is skipped. The GA snippet has already sent the
 * page view for the document the visitor arrived on, and sending it
 * twice would double-count the first page of every session.
 *
 * PostHog gets the same treatment. Its snippet captures a page view
 * when it initialises, which is also only the first document.
 *
 * Everything here is best-effort: an ad blocker that removes gtag,
 * or a browser that throws on `window.posthog`, must not break the
 * tool.
 */

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { readConsent } from "@/lib/consent";

interface GtagWindow {
  gtag?: (command: string, event: string, params?: Record<string, unknown>) => void;
  posthog?: {
    capture?: (event: string, properties?: Record<string, unknown>) => void;
  };
}

export function ToolsPageViewTracker() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (readConsent() !== "accepted") return;

    try {
      const win = window as unknown as GtagWindow;
      const title = document.title;
      win.gtag?.("event", "page_view", {
        page_path: pathname,
        page_location: window.location.href,
        page_title: title,
      });
      win.posthog?.capture?.("$pageview", {
        $current_url: window.location.href,
        $pathname: pathname,
        title,
      });
    } catch {
      /* analytics must never break the page */
    }
  }, [pathname]);

  return null;
}
