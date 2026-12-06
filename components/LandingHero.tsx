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

interface LandingHeroProps {
  /** Open an app window from the registry (used by the Wi-Fi setup modal). */
  onLaunchApp?: (appId: string) => void;
}

export function LandingHero({ onLaunchApp }: LandingHeroProps = {}) {
  const { t } = useI18n();
  const [wifiModalOpen, setWifiModalOpen] = useState(false);
  const features = REGISTERED_APPS.filter((a) => a.isOverlay !== true);

  return (
    <section className="landing">
      <header className="landing-hero">
        <div className="landing-icon">🧊</div>
        <h1 className="landing-title">{t("WebADB")}</h1>
        <p className="landing-tagline">
          {t("Run ADB on your Android device entirely from your browser. No install, no drivers, no platform-specific tooling.")}</p>
        <p className="landing-sub">
          {t("A full file manager, one-click APK install, a multi-window ADB terminal with saved shell shortcuts, a live device screencast with mouse control, an instant device screenshot button, live logcat with ANSI colors, per-core system monitor, and an installed-app manager — all from a single tab in Chrome, Edge, or Opera. No install, no drivers, runs entirely over WebUSB.")}</p>
        <div className="landing-cta">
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

      <ConnectCallout onShowWifiModal={() => setWifiModalOpen(true)} />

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

      <WifiConnectModal
        open={wifiModalOpen}
        onClose={() => setWifiModalOpen(false)}
      />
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

interface ConnectCalloutProps {
  onShowWifiModal: () => void;
}

function ConnectCallout({ onShowWifiModal }: ConnectCalloutProps) {
  const { t } = useI18n();
  const state = useAdbState();
  const session = useAdbSession();
  const supported = useAdbSupported();
  const { busy, error, clearError, connect, disconnect, switchDevice } =
    useConnectActions();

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
      {state.kind === "disconnected" && !busy && (
        <button
          type="button"
          className="connect-callout-wifi-btn"
          onClick={onShowWifiModal}
        >
          {t("📶 Connect over Wi-Fi")}</button>
      )}
      {!supported && (
        <div className="banner warn connect-callout-warn">
          {t("WebUSB is not available in this browser. Use Chrome, Edge, or Opera on desktop.")}</div>
      )}
      {error && (
        <div className="banner error connect-callout-error">
          <span>{error}</span>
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
          <Trans id="Plug your phone into USB first, then tap above. Already on the same Wi-Fi? Tap {0} to see how to enable wireless debugging." values={{ 0: <strong>{t("Connect over Wi-Fi")}</strong> }} /></p>
      )}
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

// ── WifiConnectModal ────────────────────────────────────────────────────
//
// Connect to a phone that is already listening for ADB over TCP. Uses
// the Chrome Direct Sockets API (navigator.openTCPSocket) to open a raw
// socket from the browser — no native bridge, no server.
//
// One-time setup on the phone (only required the very first time):
//   1. Enable USB debugging (Developer options).
//   2. Plug into USB once, accept the RSA fingerprint on the phone.
//   3. Enable Wireless debugging (Developer options) on the phone.
//
// After step 3 the phone listens on TCP 5555 by default and the user
// enters the device's IP + port in the form below. From then on
// webadb connects without needing the cable.
//
// Requirements:
//   - Chrome 142+
//   - Direct Sockets flag enabled:
//     chrome://flags/#enable-experimental-web-platform-features
//     (or the Direct Sockets Origin Trial token, or enterprise policy)
//   - The page must already be cross-origin isolated (webadb.online is)

interface WifiConnectModalProps {
  open: boolean;
  onClose: () => void;
}

function WifiConnectModal({ open, onClose }: WifiConnectModalProps) {
  const { t } = useI18n();
  const [host, setHost] = useState("");
  const [port, setPort] = useState(5555);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supported =
    typeof navigator !== "undefined" &&
    typeof navigator.openTCPSocket === "function";
  const [browserInfo, setBrowserInfo] = useState<{
    chromeVersion: string | null;
    fullVersion: string | null;
    platform: string | null;
    isChromium: boolean;
  } | null>(null);
  const [copiedFlag, setCopiedFlag] = useState(false);

  // Resolve Chrome / Chromium version once when the modal opens.
  // navigator.userAgentData is the modern API (Chrome 90+) and gives
  // reliable version info; fall back to parsing navigator.userAgent.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      const uaData = (
        navigator as Navigator & {
          userAgentData?: {
            brands: { brand: string; version: string }[];
            platform: string;
            getHighEntropyValues?: (
              hints: string[],
            ) => Promise<{ fullVersionList: { brand: string; version: string }[] }>;
          };
        }
      ).userAgentData;
      let chromeVersion: string | null = null;
      let fullVersion: string | null = null;
      let platform: string | null = null;
      let isChromium = false;
      if (uaData) {
        platform = uaData.platform;
        const chromium = uaData.brands.find(
          (b) => b.brand === "Chromium" || b.brand === "Google Chrome",
        );
        chromeVersion = chromium?.version ?? null;
        isChromium = !!chromium;
        try {
          if (uaData.getHighEntropyValues) {
            const hi = await uaData.getHighEntropyValues(["fullVersionList"]);
            const match = hi.fullVersionList.find(
              (b) => b.brand === "Chromium" || b.brand === "Google Chrome",
            );
            fullVersion = match?.version ?? null;
          }
        } catch {
          /* not allowed in this context — fine, brand.version is enough */
        }
      }
      if (!chromeVersion) {
        // Fallback: parse the legacy UA string. Matches both
        // "Chrome/150.0.7871.114" and "Edg/150.0.x" etc.
        const m = navigator.userAgent.match(
          /(?:Chrome|Chromium|Edg)\/(\d+)/,
        );
        if (m) chromeVersion = m[1];
      }
      if (!cancelled) {
        setBrowserInfo({ chromeVersion, fullVersion, platform, isChromium });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  async function copyFlagUrl() {
    const url = "chrome://flags/#enable-experimental-web-platform-features";
    try {
      await navigator.clipboard.writeText(url);
      setCopiedFlag(true);
      window.setTimeout(() => setCopiedFlag(false), 1800);
    } catch {
      // Clipboard API can be blocked (insecure context, permissions,
      // focus). Fall back to a legacy execCommand + a visible URL so
      // the user can still copy it manually.
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        setCopiedFlag(true);
        window.setTimeout(() => setCopiedFlag(false), 1800);
      } catch {
        // give up — the URL is still visible on screen
      } finally {
        document.body.removeChild(ta);
      }
    }
  }

  if (!open) return null;

  async function handleConnect() {
    setBusy(true);
    setError(null);
    try {
      const { getAdbClient } = await import("@/lib/adb-client");
      await getAdbClient().connectOverTcp(host.trim(), port);
      // On success the AppState transitions to connected and the
      // landing page unmounts — no need to close the modal here.
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wifi-modal-title"
      onClick={busy ? undefined : onClose}
    >
      <div
        className="modal-window wifi-setup-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-titlebar">
          <span className="modal-title-icon" aria-hidden="true">📶</span>
          <span id="wifi-modal-title" className="modal-title">
            {t("Connect over Wi-Fi")}</span>
          <button
            type="button"
            className="window-ctrl window-ctrl-close modal-close"
            onClick={onClose}
            disabled={busy}
            aria-label={t("Close")}
          />
        </div>

        <div className="modal-body">
          <p className="wifi-modal-lede">
            {t("Enter the device's IP address and port. The phone must already be listening for ADB over TCP — see the prerequisites below.")}</p>

          {!supported && (
            <DirectSocketsSetupGuide
              browserInfo={browserInfo}
              copiedFlag={copiedFlag}
              onCopyFlag={copyFlagUrl}
            />
          )}

          <form
            className="wifi-modal-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (supported && host.trim() && !busy) void handleConnect();
            }}
          >
            <label className="wifi-modal-field">
              <span>{t("IP address")}</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                placeholder="192.168.1.42"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                disabled={!supported || busy}
                required
              />
            </label>
            <label className="wifi-modal-field wifi-modal-field-port">
              <span>{t("Port")}</span>
              <input
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(e) =>
                  setPort(Number.parseInt(e.target.value, 10) || 5555)
                }
                disabled={!supported || busy}
                required
              />
            </label>
            <button
              type="submit"
              className="primary wifi-modal-connect-btn"
              disabled={!supported || !host.trim() || busy}
            >
              {(busy ? t("Connecting…") : t("Connect"))}
            </button>
          </form>

          {error && (
            <div className="banner error" style={{ marginTop: 12 }}>
              <span>{error}</span>
              <button
                type="button"
                className="banner-dismiss"
                onClick={() => setError(null)}
                aria-label={t("Dismiss error")}
              >
                ✕
              </button>
            </div>
          )}

          <details className="wifi-modal-prereqs">
            <summary>{t("Prerequisites on the phone")}</summary>
            <ol>
              <li>
                <Trans id="Enable {0} in Developer options." values={{ 0: <strong>{t("USB debugging")}</strong> }} /></li>
              <li>
                <Trans id="Plug into USB {0}, accept the RSA fingerprint on the phone, and tick {1}." values={{ 0: <strong>{t("once")}</strong>, 1: <em>{t("Always allow from this computer")}</em> }} /></li>
              <li>
                <Trans id="Enable {0} in Developer options (Xiaomi / HyperOS: under {1}). The phone will display its IP address and a port — usually {2}." values={{ 0: <strong>{t("Wireless debugging")}</strong>, 1: <em>{t("Debugging")}</em>, 2: <code>5555</code> }} /></li>
              <li>
                {t("Unplug the USB cable. The phone keeps listening on the wireless-debug port until you toggle it off or reboot.")}</li>
            </ol>
          </details>
        </div>
      </div>
    </div>
  );
}

// ── DirectSocketsSetupGuide ──────────────────────────────────────────────
//
// Shown inside the Wi-Fi modal when navigator.openTCPSocket is not
// available. The most likely reasons are:
//   - Browser is not Chrome 142+
//   - Chrome 142+ but the experimental-web-platform-features flag
//     has not been enabled (or the browser hasn't been relaunched
//     since enabling it)
//   - Page is not cross-origin isolated (would also break here, but
//     webadb.online is configured for COI)
//
// We try to surface which one it is. `browserInfo` gives us the
// Chrome major version (from navigator.userAgentData); if it's < 142
// we tell the user to upgrade, otherwise we point at the flag and
// give them a one-click copy of the chrome://flags URL.

interface DirectSocketsSetupGuideProps {
  browserInfo: {
    chromeVersion: string | null;
    fullVersion: string | null;
    platform: string | null;
    isChromium: boolean;
  } | null;
  copiedFlag: boolean;
  onCopyFlag: () => void;
}

function DirectSocketsSetupGuide({
  browserInfo,
  copiedFlag,
  onCopyFlag,
}: DirectSocketsSetupGuideProps) {
  const { t } = useI18n();
  const major = browserInfo?.chromeVersion
    ? Number.parseInt(browserInfo.chromeVersion, 10)
    : null;
  const isChromium = browserInfo?.isChromium ?? false;
  const tooOld = major !== null && major < 142;
  const nonChrome = browserInfo !== null && !isChromium;

  return (
    <div className="banner warn direct-sockets-guide" role="alert">
      <div className="direct-sockets-guide-header">
        <Trans id="{0} webadb needs the browser's raw TCP socket API to talk to your phone over Wi-Fi." values={{ 0: <strong>{t("Direct Sockets is not available.")}</strong> }} /></div>

      <table className="direct-sockets-browserinfo">
        <tbody>
          <tr>
            <th>{t("Browser")}</th>
            <td>
              {browserInfo === null ? (
                <span className="muted">{t("Detecting…")}</span>
              ) : isChromium ? (
                <>{t("Chromium-based browser")}</>
              ) : (
                <>
                  {t("Not a Chromium-based browser{0}", { 0: browserInfo.platform
                    ? ` (${browserInfo.platform})`
                    : "" })}
                </>
              )}
            </td>
          </tr>
          <tr>
            <th>{t("Chrome version")}</th>
            <td>
              {browserInfo === null ? (
                <span className="muted">{t("Detecting…")}</span>
              ) : browserInfo.chromeVersion ? (
                <>
                  <span className="mono">
                    {browserInfo.fullVersion ??
                      browserInfo.chromeVersion}
                  </span>
                  {major !== null && (
                    <span
                      className={
                        tooOld
                          ? "badge bad"
                          : "badge ok"
                      }
                    >
                      {tooOld
                        ? `needs ≥ 142`
                        : `OK (≥ 142)`}
                    </span>
                  )}
                </>
              ) : (
                <span className="muted">unknown</span>
              )}
            </td>
          </tr>
          <tr>
            <th>{t("Feature flag")}</th>
            <td>
              <span className="badge bad">off</span>{" "}
              <code className="mono small">
                enable-experimental-web-platform-features
              </code>
            </td>
          </tr>
        </tbody>
      </table>

      {nonChrome && (
        <p className="direct-sockets-explainer">
          {t("Direct Sockets is only available in Chromium-based browsers (Chrome, Edge, Opera, Brave, Arc…). If you're using Firefox or Safari, you'll need to switch to Chrome 142 or later to use ADB over Wi-Fi.")}</p>
      )}

      {!nonChrome && tooOld && (
        <p className="direct-sockets-explainer">
          {t("Your Chrome is older than 142. Upgrade to a recent Chrome and you'll get Direct Sockets as an experimental feature.")}</p>
      )}

      {!nonChrome && !tooOld && (
        <>
          <p className="direct-sockets-explainer">
            {t("Your browser version is recent enough. The Direct Sockets API ships behind a feature flag in stable Chrome — enable it and restart:")}</p>
          <ol className="direct-sockets-steps">
            <li>
              <Trans id="{0} We can't link to {1} directly (the browser blocks clicks from regular pages), but click the button below to copy the URL, then paste it into Chrome's address bar." values={{ 0: <strong>{t("Open Chrome's flags page.")}</strong>, 1: <code>chrome://…</code> }} /></li>
            <li>
              <Trans id="Find {0}, switch it to {1}, then click the blue {2} button at the bottom." values={{ 0: <em>{t("Experimental Web Platform features")}</em>, 1: <strong>{t("Enabled")}</strong>, 2: <strong>{t("Relaunch")}</strong> }} /></li>
            <li>
              <Trans id="Come back to this page and try {0} again." values={{ 0: <strong>{t("Connect")}</strong> }} /></li>
          </ol>

          <div className="direct-sockets-actions">
            <button
              type="button"
              className="primary"
              onClick={onCopyFlag}
            >
              {(copiedFlag ? t("✓ Copied! Paste in address bar") : t("Copy flags URL"))}
            </button>
            <code className="direct-sockets-flagurl mono small">
              chrome://flags/#enable-experimental-web-platform-features
            </code>
          </div>
        </>
      )}
    </div>
  );
}