import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description:
    "What cookies and local storage WebADB Online uses, why, and how to accept or reject non-essential cookies.",
  alternates: { canonical: "https://webadb.online/cookies/" },
};

export default function CookiesPage() {
  return (
    <article>
      <h1>Cookie Policy</h1>
      <p className="legal-meta">Last updated: December 24, 2026</p>

      <p>
        This policy describes the cookies and browser storage used by
        webadb.online. It supplements our{" "}
        <a href="/privacy/">Privacy Policy</a>. Some entries are set by us;
        others are set by third-party providers we use for analytics or
        advertising.
      </p>

      <h2>1. Essential storage</h2>
      <p>
        These are needed for basic preferences and the site to work. They are
        stored in your browser and are not used to track you across other
        sites.
      </p>
      <ul>
        <li>
          <code>webadb.online:consent</code> — remembers whether you accepted
          or rejected non-essential cookies.
        </li>
        <li>
          <code>webadb.online:theme</code> — remembers whether you chose the
          light or dark appearance.
        </li>
        <li>
          saved shell shortcuts, UI layout and language preferences — stored
          locally by the app when you use those features.
        </li>
      </ul>

      <h2>2. Analytics cookies</h2>
      <p>
        When you choose “Accept all”, we load Google Analytics 4 and PostHog.
        They store identifiers so we can count visits and understand which
        tools are useful. We do not load them before you accept.
      </p>
      <ul>
        <li>
          <strong>Google Analytics 4</strong> — uses cookies such as{" "}
          <code>_ga</code> and <code>_ga_*</code> to distinguish users and
          sessions. See{" "}
          <a
            href="https://policies.google.com/technologies/cookies"
            rel="nofollow"
          >
            Google’s cookie information
          </a>
          .
        </li>
        <li>
          <strong>PostHog</strong> — uses local storage or cookies under the{" "}
          <code>ph_</code> prefix to identify a browser and record usage
          events. See{" "}
          <a href="https://posthog.com/privacy" rel="nofollow">
            PostHog’s privacy policy
          </a>
          .
        </li>
      </ul>

      <h2>3. Advertising cookies</h2>
      <p>
        If Google AdSense or other advertising partners are enabled on the
        site, those partners may set cookies to show, measure and personalize
        ads. Google is a third-party vendor and may use cookies to serve ads
        based on your prior visits to this site or other sites.
      </p>
      <p>
        You can opt out of personalized advertising through{" "}
        <a href="https://www.google.com/settings/ads" rel="nofollow">
          Google Ads Settings
        </a>{" "}
        or{" "}
        <a href="https://www.aboutads.info/choices/" rel="nofollow">
          aboutads.info
        </a>
        . Advertising tags will not be loaded before the required consent.
      </p>

      <h2>4. Changing your choice</h2>
      <p>
        When you first visit the app or tools section, a banner asks whether
        you accept non-essential cookies. Choose “Reject non-essential” to
        continue with only essential storage. Choose “Accept all” to allow
        analytics and, when enabled, advertising cookies.
      </p>
      <p>
        To change your choice later, clear the site data for{" "}
        <code>webadb.online</code> in your browser settings and reload the
        page. The banner will appear again. You can also use the “Cookie
        settings” link in the footer of the tools section.
      </p>

      <h2>5. Browser controls</h2>
      <p>
        Most browsers let you block or delete cookies from their settings.
        Blocking essential storage may reset preferences such as your theme or
        language. Blocking analytics and advertising cookies does not affect
        the USB/ADB connection, because device communication happens directly
        between your browser and your phone.
      </p>

      <h2>6. More information</h2>
      <p>
        For the categories of data, purposes, and your rights, see the{" "}
        <a href="/privacy/">Privacy Policy</a>. For questions, use the{" "}
        <a href="/contact/">contact page</a>.
      </p>
    </article>
  );
}
