"use client";

import { useCallback, useEffect, useState } from "react";

import {
  CONSENT_EVENT,
  OPEN_CONSENT_EVENT,
  readConsent,
  writeConsent,
  type ConsentValue,
} from "@/lib/consent";
import {
  GA4_MEASUREMENT_ID,
  GA4_SNIPPET,
  POSTHOG_SNIPPET,
} from "@/components/SiteScripts";

interface ConsentWindow extends Window {
  __webadbAnalyticsLoaded?: boolean;
  gtag?: (...args: unknown[]) => void;
}

function loadAnalytics(): void {
  if (typeof window === "undefined") return;
  const win = window as ConsentWindow;
  if (win.__webadbAnalyticsLoaded) return;
  win.__webadbAnalyticsLoaded = true;

  try {
    win.gtag?.("consent", "update", {
      ad_storage: "granted",
      ad_user_data: "granted",
      ad_personalization: "granted",
      analytics_storage: "granted",
    });
  } catch {
    /* consent mode is best effort */
  }

  // Google Analytics 4. gtag.js is only fetched after consent.
  if (!document.querySelector('script[data-webadb-ga4="1"]')) {
    const loader = document.createElement("script");
    loader.async = true;
    loader.src = `https://www.googletagmanager.com/gtag/js?id=${GA4_MEASUREMENT_ID}`;
    loader.dataset.webadbGa4 = "1";
    document.head.appendChild(loader);

    const config = document.createElement("script");
    config.dataset.webadbGa4 = "1";
    config.textContent = GA4_SNIPPET;
    document.head.appendChild(config);
  }

  // PostHog. Keeping the official snippet verbatim makes it easy to
  // re-paste when the SDK version is bumped.
  if (!document.querySelector('script[data-webadb-posthog="1"]')) {
    const posthog = document.createElement("script");
    posthog.dataset.webadbPosthog = "1";
    posthog.textContent = POSTHOG_SNIPPET;
    document.head.appendChild(posthog);
  }
}

export function ConsentManager() {
  const [consent, setConsent] = useState<ConsentValue | null | undefined>(undefined);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const existing = readConsent();
    setConsent(existing);
    setOpen(existing === null);
    if (existing === "accepted") loadAnalytics();

    const onOpen = () => setOpen(true);
    const onConsent = (event: Event) => {
      const next = (event as CustomEvent<ConsentValue>).detail;
      setConsent(next);
    };
    window.addEventListener(OPEN_CONSENT_EVENT, onOpen);
    window.addEventListener(CONSENT_EVENT, onConsent);
    return () => {
      window.removeEventListener(OPEN_CONSENT_EVENT, onOpen);
      window.removeEventListener(CONSENT_EVENT, onConsent);
    };
  }, []);

  const accept = useCallback(() => {
    writeConsent("accepted");
    setConsent("accepted");
    setOpen(false);
    loadAnalytics();
  }, []);

  const reject = useCallback(() => {
    const previous = consent;
    writeConsent("rejected");
    setConsent("rejected");
    setOpen(false);
    // Removing already-loaded scripts is not reliable; a reload guarantees
    // that a visitor who changes their mind is not left with active trackers.
    if (previous === "accepted") window.location.reload();
  }, [consent]);

  if (!open) return null;

  return (
    <aside
      className="webadb-consent"
      role="dialog"
      aria-live="polite"
      aria-label="Cookie consent"
    >
      <div className="webadb-consent-copy">
        <strong>Cookies</strong>
        <p>
          We use essential storage for your theme and preferences, and
          analytics cookies to understand how the tools are used. If ads are
          enabled, advertising cookies may also be used.{" "}
          <a href="/privacy/">Privacy policy</a> ·{" "}
          <a href="/cookies/">Cookie policy</a>
        </p>
      </div>
      <div className="webadb-consent-actions">
        <button type="button" className="webadb-consent-reject" onClick={reject}>
          Reject non-essential
        </button>
        <button type="button" className="webadb-consent-accept" onClick={accept}>
          Accept all
        </button>
      </div>
    </aside>
  );
}
