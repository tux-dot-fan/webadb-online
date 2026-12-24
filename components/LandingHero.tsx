"use client";

/**
 * The landing page shown when no app windows are open. Acts as both
 * the first thing the user sees and the primary SEO-visible content
 * on the page (the surrounding <head> metadata reinforces this for
 * crawlers, but the markup below is what humans actually read).
 *
 * The feature grid is driven by REGISTERED_APPS (filtering out the
 * overlay chrome — Apps / Search / Settings — because they're UI,
 * not user-facing features). Adding a new app with a `description`
 * in lib/app-registry.ts automatically surfaces it here.
 *
 * The big Connect button at the top of the page is the primary CTA
 * for users who arrive without a device already paired.
 */

import { useEffect, useState } from "react";

import { REGISTERED_APPS } from "@/lib/app-registry";
import { useAdbState, useAdbSession, useAdbSupported } from "@/lib/use-adb";
import { useConnectActions } from "@/lib/use-connect-actions";
import { useI18n } from "@/lib/i18n/provider";
import { Trans } from "@/lib/i18n/trans";
import { openConsentSettings } from "@/lib/consent";
import { LandingTools } from "@/components/LandingTools";
import {
  ConnectionGuideDialog,
  classifyConnectError,
  type ConnectGuideReason,
} from "@/components/ConnectionGuide";

export function LandingHero() {
  const { t, locale } = useI18n();
  const features = REGISTERED_APPS.filter((a) => a.isOverlay !== true);

  return (
    <section className="landing">
      <header className="landing-hero">
        <div className="landing-icon">🧊</div>
        <h1 className="landing-title">{t("WebADB")}</h1>
        <p className="landing-tagline">
          {t("Run ADB on your Android device entirely from your browser, over a USB cable. No install, no drivers, no platform-specific tooling.")}</p>
        <p className="landing-sub">
          {t("A full file manager, one-click APK install, a multi-window ADB terminal with saved shell shortcuts, a live device screencast with mouse control, an instant device screenshot button, live logcat with ANSI colors, per-core system monitor, and an installed-app manager — all from a single tab in Chrome, Edge, or Opera. No install, no drivers — plug in a USB cable and it runs entirely over WebUSB.")}</p>
        <div className="landing-cta">
          <a
            className="landing-cta-link"
            href={locale === "en" ? "/tools/" : `/tools/${locale}/`}
          >
            <Trans id="🧰 Browser tools{0}" values={{ 0: <span className="landing-cta-link-arrow" aria-hidden="true">
              →
            </span> }} />
          </a>
          <a className="landing-cta-link" href="/blog/">
            <Trans id="📝 Read the blog{0}" values={{ 0: <span className="landing-cta-link-arrow" aria-hidden="true">
              →
            </span> }} />
          </a>
          <a
            className="landing-cta-link"
            href="/blog/2026/08/11/How-to-use-webadb-online/"
          >
            <Trans id="🚀 How to use webadb.online{0}" values={{ 0: <span className="landing-cta-link-arrow" aria-hidden="true">
              →
            </span> }} />
          </a>
        </div>
      </header>

      <ConnectCallout />

      <h2 className="landing-section-title">{t("What you can do")}</h2>
      <ul className="landing-features" aria-label={t("Features")}>
        {features.map((app) => (
          <li key={app.id} className="landing-feature">
            <div className="landing-feature-icon" aria-hidden="true">
              {app.icon}
            </div>
            <div className="landing-feature-body">
              <h3 className="landing-feature-name">{t(app.title)}</h3>
              <p className="landing-feature-desc">{t(app.description ?? "")}</p>
            </div>
          </li>
        ))}
      </ul>

      <LandingTools />

      <h2 className="landing-section-title">{t("How to connect")}</h2>
      <ol className="landing-steps">
        <li>
          <Trans id="{0} on your Android phone ({1})." values={{ 0: <strong>{t("Enable USB debugging")}</strong>, 1: <em>{t("Settings → Developer options → USB debugging")}</em> }} /></li>
        <li>
          <Trans id="{0} and pick the “File transfer / MTP” mode on the phone prompt." values={{ 0: <strong>{t("Plug into USB")}</strong> }} /></li>
        <li>
          <Trans id="Hit the big {0} button above, pick your phone in the browser dialog, then tap {1} on the phone’s RSA fingerprint prompt." values={{ 0: <strong>{t("Connect device")}</strong>, 1: <strong>{t("Allow")}</strong> }} /></li>
        <li>
          <Trans id="Pick an app from the {0} below ({1}) — most work with the device already plugged in." values={{ 0: <strong>{t("Dock")}</strong>, 1: <span aria-hidden="true">🧊</span> }} /></li>
      </ol>

      <p className="landing-foot">
        {t("WebADB is open source and runs entirely client-side. Your USB traffic never leaves the browser; nothing is uploaded to any server.")}</p>

      <nav className="landing-legal" aria-label="Legal">
        <a href="/privacy/">Privacy</a>
        <a href="/terms/">Terms</a>
        <a href="/about/">About</a>
        <a href="/contact/">Contact</a>
        <button type="button" onClick={openConsentSettings}>
          Cookie settings
        </button>
      </nav>
    </section>
  );
}

// ── ConnectCallout ────────────────────────────────────────────────────────
//
// The big Connect / Disconnect CTA at the top of the landing page.
// Shows different content depending on the connection state:
//   • disconnected → primary "Connect device" button (large, centered)
//   • requesting / connecting → disabled button with status text
//   • connected → device banner with Disconnect + Switch side-by-side
//   • error → error banner + retry button
//
// `useConnectActions` shares its `busy` / `error` state with the
// topbar so opening two prompts at once is impossible.

function ConnectCallout() {
  const { t } = useI18n();
  const state = useAdbState();
  const session = useAdbSession();
  const supported = useAdbSupported();
  const { busy, error, clearError, connect, disconnect, switchDevice } =
    useConnectActions();
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideReason, setGuideReason] = useState<ConnectGuideReason>("setup");

  useEffect(() => {
    if (!error) return;
    const reason = classifyConnectError(error);
    if (reason) {
      setGuideReason(reason);
      setGuideOpen(true);
    }
  }, [error]);

  const errorText = (() => {
    if (!error) return null;
    const reason = classifyConnectError(error);
    if (reason === "no-device") {
      return t("No phone was picked in the browser dialog. Check USB debugging and the cable.");
    }
    if (reason === "auth") {
      return t("The phone did not approve this computer. Unlock it and tap Allow.");
    }
    return error;
  })();

  if (state.kind === "connected" && session) {
    return (
      <div className="connect-callout connected">
        <div className="connect-callout-info">
          <div className="connect-callout-status">{t("✅ Connected")}</div>
          <div className="connect-callout-device">
            <span className="mono">
              {state.serial || "unknown device"}
            </span>
            {state.banner && (
              <span className="connect-callout-banner">{state.banner}</span>
            )}
          </div>
        </div>
        <div className="connect-callout-actions">
          <button
            className="primary"
            disabled={busy}
            onClick={() => void switchDevice()}
          >
            {t("🔁 Switch device")}</button>
          <button
            className="ghost-danger"
            disabled={busy}
            onClick={() => void disconnect()}
          >
            {t("🔌 Disconnect")}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="connect-callout">
      <button
        className="connect-callout-button primary"
        disabled={busy || !supported}
        onClick={() => void connect()}
      >
        {busy ? <BusyLabel state={state} /> : "🔗 Connect device"}
      </button>
      {!supported && (
        <div className="banner warn connect-callout-warn">
          {t("WebUSB is not available in this browser. Use Chrome, Edge, or Opera on desktop.")}</div>
      )}
      {state.kind === "requesting" && (
        <p className="connect-callout-hint connect-callout-step">
          {t("Pick your phone in the browser dialog. If the list is empty, USB debugging may be off.")}
        </p>
      )}
      {state.kind === "connecting" && (
        <div className="connect-auth-hint" role="status">
          <strong>{t("Look at your phone.")}</strong>{" "}
          {t("If a USB debugging prompt is showing, unlock the phone and tap Allow. Check Always allow to skip this next time.")}
        </div>
      )}
      {errorText && (
        <div className="banner error connect-callout-error">
          <span>{errorText}</span>
          <button
            type="button"
            className="banner-dismiss"
            onClick={clearError}
            aria-label={t("Dismiss error")}
          >
            ✕
          </button>
        </div>
      )}
      {state.kind === "disconnected" && !error && (
        <p className="connect-callout-hint">
          <Trans
            id="A {0} is required. Plug your phone into the computer and tap Connect above — webadb talks to your phone over USB only, there is no wireless connection."
            values={{ 0: <strong>{t("USB cable")}</strong> }}
          />
        </p>
      )}
      <button
        type="button"
        className="connect-guide-link"
        onClick={() => {
          setGuideReason(error ? classifyConnectError(error) ?? "setup" : "setup");
          setGuideOpen(true);
        }}
      >
        {t("First time connecting? Open the connection guide")}
      </button>
      <ConnectionGuideDialog
        open={guideOpen}
        reason={guideReason}
        onClose={() => setGuideOpen(false)}
        onRetry={() => {
          clearError();
          void connect();
        }}
      />
    </div>
  );
}

function BusyLabel({
  state,
}: {
  state: ReturnType<typeof useAdbState>;
}) {
  const { t } = useI18n();
  if (state.kind === "requesting") return <>{t("Awaiting device…")}</>;
  if (state.kind === "connecting") return <>{t("Connecting…")}</>;
  return <>{t("Working…")}</>;
}
