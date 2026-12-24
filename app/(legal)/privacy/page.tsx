import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How WebADB Online handles device data, analytics, cookies, and advertising. WebADB runs in your browser; device traffic is never uploaded.",
  alternates: { canonical: "https://webadb.online/privacy/" },
};

export default function PrivacyPage() {
  return (
    <article>
      <h1>Privacy Policy</h1>
      <p className="legal-meta">Last updated: December 24, 2026</p>

      <p>
        WebADB Online (<strong>“WebADB”</strong>, <strong>“we”</strong>,{" "}
        <strong>“us”</strong>) is a browser-based Android debugging tool. This
        policy explains what information is processed when you use
        webadb.online, why, and the choices you have.
      </p>

      <div className="legal-note">
        <strong>Short version:</strong> your phone, files, APKs, shell output
        and USB traffic are handled by your browser and your device. We do not
        receive or store them. We use privacy-friendly usage analytics only
        after you consent, and we may use Google AdSense advertising cookies
        when ads are enabled.
      </div>

      <h2>1. Device and file data</h2>
      <p>
        WebADB connects to an Android device through WebUSB. The ADB session,
        file transfers, APK installs, screenshots, logcat output, shell
        commands and screencast stream travel directly between your browser
        and your device. They are not uploaded to a WebADB server.
      </p>
      <p>
        The site is a static export. There is no WebADB API or backend that
        receives your device data. Files you select in the browser stay in
        the browser unless you explicitly send them to a connected device.
      </p>
      <p>
        Some app features keep preferences or shortcuts in your browser’s
        local storage (for example your theme, language, saved shell command
        list or UI layout). That data stays on your computer and can be
        cleared through your browser settings.
      </p>

      <h2>2. Information we process</h2>
      <h3>Usage analytics</h3>
      <p>
        With your consent, we use Google Analytics 4 (measurement ID{" "}
        <code>G-Z6XNXQMH3E</code>) and PostHog (US Cloud) to understand which
        pages and tools are used, how often, and which browsers or device
        types visit the site. These services may process:
      </p>
      <ul>
        <li>the page you visited and the referring page;</li>
        <li>your browser type, operating system, screen size and language;</li>
        <li>an approximate location derived from your IP address;</li>
        <li>interactions such as clicks on links or tool controls; and</li>
        <li>cookie or local-storage identifiers used to distinguish visits.</li>
      </ul>
      <p>
        We do not send the contents of your phone, files, shell history or
        APK contents to analytics services. Analytics scripts are loaded only
        after you choose “Accept all” in the cookie banner.
      </p>

      <h3>Server and security logs</h3>
      <p>
        The site is hosted on Cloudflare Pages. Cloudflare may process
        standard request information such as your IP address, browser
        user-agent, requested URL and timestamps to deliver the site, protect
        it from abuse and keep it available. We do not use those logs to
        identify individual visitors.
      </p>

      <h2>3. Cookies and similar technologies</h2>
      <p>
        Cookies are small text files stored by your browser. We also use
        localStorage for preferences and the consent choice. The categories
        are:
      </p>
      <ul>
        <li>
          <strong>Essential:</strong> the consent choice, theme and language
          preferences, and local UI state needed for the site to work. These
          do not require consent.
        </li>
        <li>
          <strong>Analytics:</strong> Google Analytics and PostHog identifiers
          that help us measure usage. These are loaded only after consent.
        </li>
        <li>
          <strong>Advertising:</strong> when Google AdSense or another
          advertising partner is enabled, those partners may set cookies to
          show and measure ads. Advertising scripts are not loaded before the
          required consent.
        </li>
      </ul>
      <p>
        See our <a href="/cookies/">Cookie Policy</a> for the specific
        categories and how to change your choice.
      </p>

      <h2>4. Advertising and Google</h2>
      <p>
        We may display advertising through Google AdSense on some pages. When
        advertising is enabled:
      </p>
      <ul>
        <li>
          Third-party vendors, including Google, use cookies to serve ads
          based on a user’s prior visits to this website or other websites.
        </li>
        <li>
          Google’s use of advertising cookies enables it and its partners to
          serve ads to users based on their visit to this site and/or other
          sites on the Internet.
        </li>
        <li>
          Users may opt out of personalized advertising by visiting{" "}
          <a href="https://www.google.com/settings/ads" rel="nofollow">
            Google Ads Settings
          </a>
          . Alternatively, users can opt out of some third-party vendors’ use
          of cookies for personalized advertising by visiting{" "}
          <a href="https://www.aboutads.info/choices/" rel="nofollow">
            aboutads.info
          </a>
          .
        </li>
        <li>
          Users in the EEA, UK or Switzerland can manage consent through the
          cookie banner and the advertising partner’s consent tools.
        </li>
      </ul>
      <p>
        For more information about how Google uses data, see{" "}
        <a
          href="https://policies.google.com/technologies/partner-sites"
          rel="nofollow"
        >
          How Google uses information from sites or apps that use our services
        </a>
        .
      </p>

      <h2>5. How we use information</h2>
      <ul>
        <li>to operate, maintain and improve the tools and content;</li>
        <li>to understand aggregate usage and diagnose technical problems;</li>
        <li>to show and measure advertising, if enabled;</li>
        <li>to prevent abuse and protect the security of the site; and</li>
        <li>to comply with legal obligations.</li>
      </ul>

      <h2>6. Sharing and processors</h2>
      <p>
        We share information with service providers that help us run the site,
        including Cloudflare (hosting), Google (Analytics and, when enabled,
        AdSense), and PostHog (product analytics). Those providers process
        information under their own terms and privacy policies. We do not sell
        personal information for money.
      </p>
      <p>
        We may disclose information if required by law or if necessary to
        protect the rights, safety or security of our users or the site.
      </p>

      <h2>7. Retention</h2>
      <p>
        We retain analytics data for as long as needed to understand usage and
        improve the site, according to the retention settings of the analytics
        providers. Server logs are retained by our hosting provider for a
        limited period for security and operational purposes. Consent choices
        stay in your browser until you clear your storage or change the choice.
      </p>

      <h2>8. Your choices and rights</h2>
      <p>
        You can accept or reject non-essential cookies through the cookie
        banner. You can also clear cookies and local storage in your browser
        settings, which will remove the saved consent choice and make the
        banner appear again. Blocking cookies may not stop the tools from
        working, because device communication does not depend on cookies.
      </p>
      <p>
        Depending on where you live, you may have rights to access, correct,
        delete or restrict the processing of personal information, or to
        object to certain processing. To make a request, contact us through
        the <a href="/contact/">contact page</a>. We may need to verify your
        request before acting on it.
      </p>

      <h2>9. International transfers</h2>
      <p>
        Our providers operate globally. Information may be processed in the
        United States or other countries where the providers or their
        subprocessors operate. Where required, the providers use appropriate
        safeguards for those transfers.
      </p>

      <h2>10. Children</h2>
      <p>
        WebADB is a developer tool and is not directed to children under 13.
        We do not knowingly collect personal information from children. If
        you believe a child has provided information, contact us and we will
        take appropriate steps.
      </p>

      <h2>11. Changes</h2>
      <p>
        We may update this policy as the site or the law changes. The date at
        the top shows the latest revision. Material changes will be reflected
        on this page.
      </p>

      <h2>12. Contact</h2>
      <p>
        Questions or privacy requests can be sent through the{" "}
        <a href="/contact/">contact page</a> or the{" "}
        <a
          href="https://github.com/tux-dot-fan/webadb-online/issues"
          rel="nofollow"
        >
          WebADB GitHub Issues tracker
        </a>
        . The project is maintained as an open-source project at{" "}
        <a href="https://github.com/tux-dot-fan/webadb-online" rel="nofollow">
          github.com/tux-dot-fan/webadb-online
        </a>
        .
      </p>
    </article>
  );
}
