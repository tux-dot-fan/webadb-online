/**
 * The scripts every page of the site loads in its `<head>`.
 *
 * They are shared by two independent root layouts — the WebADB app
 * (`app/(app)/layout.tsx`) and the standalone tools section
 * (`app/(tools)/layout.tsx` and `app/(tools-l10n)/…`) — so they live
 * here instead of being pasted into each layout. Two copies of a
 * tracking snippet drift; one copy does not.
 *
 * The theme boot script is here for the same reason: it must run before
 * React hydrates so the first paint is in the right theme, and both
 * layouts need it.
 *
 * The **locale** boot script is deliberately NOT here — it belongs to
 * the app alone. The app picks its language from `?lang=` /
 * localStorage, while the tools section takes its language from the
 * URL path. Sharing the script would let the stored preference
 * overwrite the URL's language on a tools page.
 */

/**
 * Resolve the stored theme before the first paint.
 *
 * Mirrors `resolveTheme()` in `lib/theme.ts` — keep them in sync.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var k="webadb.online:theme";var v=localStorage.getItem(k);var t=(v==="light"||v==="dark")?v:(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.setAttribute("data-theme",t);}catch(e){}})();`;

/** Google Analytics 4 — measurement ID is the only thing that changes. */
export const GA4_MEASUREMENT_ID = "G-Z6XNXQMH3E";
export const GA4_SNIPPET = `window.dataLayer = window.dataLayer || [];
if (typeof window.gtag !== 'function') { window.gtag = function(){ window.dataLayer.push(arguments); }; }
gtag('js', new Date());
gtag('config', 'G-Z6XNXQMH3E');`;

/**
 * PostHog — product analytics. US Cloud project 808690.
 *
 * The official snippet is used verbatim so it can be re-pasted from
 * PostHog settings when the SDK version bumps.
 *
 * array.js is fetched from us-assets.i.posthog.com with
 * crossOrigin="anonymous", and that host answers with
 * `access-control-allow-origin: *`, so the load survives the
 * COEP: require-corp policy the site is served under. The ingestion
 * endpoints (us.i.posthog.com/e/) echo the calling origin back in
 * `access-control-allow-origin`, so events go out over CORS too.
 *
 * `capture_pageview` is pinned to `true` rather than left to the
 * `2026-08-30` defaults, which resolve it to `history_change` — a
 * mode that needs the history-autocapture extension, which the plain
 * snippet does not load.
 */
export const CONSENT_DEFAULT_SNIPPET = `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
  functionality_storage: 'granted',
  security_storage: 'granted',
});`;

export const POSTHOG_SNIPPET = `!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
posthog.init('phc_u2sfoccS7JAdCMcL2y3psFZNe2tfGXmporBMS9sRR9TE', {
api_host: 'https://us.i.posthog.com',
defaults: '2026-08-30',
capture_pageview: true,
})`;

/** Theme boot + Consent Mode defaults. Analytics is loaded only after consent. */
export function SiteScripts() {
  return (
    <>
      {/* Resolve the user's theme synchronously, BEFORE React hydrates,
          so the page paints in the right colors on the very first frame.
          Without this the user sees a light flash for ~100 ms while the
          JS bundle loads. */}
      <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      {/* Consent Mode defaults. Analytics is only allowed to load after
          the visitor accepts non-essential cookies (see ConsentManager).
          Keeping the default denied also means any future AdSense or
          Google tag added to the page starts in the correct state. */}
      <script dangerouslySetInnerHTML={{ __html: CONSENT_DEFAULT_SNIPPET }} />
    </>
  );
}
