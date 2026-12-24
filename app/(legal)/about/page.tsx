import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description:
    "WebADB Online is an open-source, browser-based ADB client and collection of Android tools that run entirely over WebUSB.",
  alternates: { canonical: "https://webadb.online/about/" },
};

export default function AboutPage() {
  return (
    <article>
      <h1>About WebADB</h1>
      <p className="legal-meta">Last updated: December 24, 2026</p>

      <p>
        <strong>WebADB Online</strong> is a browser-based Android debugging
        toolkit. It lets you connect an Android phone over USB and use ADB
        directly in Chrome, Edge or Opera — no desktop installation, no
        drivers, and no browser extension.
      </p>

      <p>
        The project started with a simple question: why should Android
        debugging require a local toolchain when the browser already has
        WebUSB? Today the site includes a full file manager, APK install,
        multi-window shell, screenshots, logcat, a system monitor, an app
        manager, screencast and a growing collection of single-purpose tools.
      </p>

      <h2>How it works</h2>
      <p>
        WebADB implements the ADB protocol in the browser using the
        open-source <code>ya-webadb</code> libraries. The page is a static
        export served from Cloudflare Pages. Your device traffic and files
        stay between your browser and your phone; there is no WebADB backend
        that receives them.
      </p>
      <p>
        Everything HTTPS, no account, no install. The site uses standard web
        analytics (with consent) to understand which tools are useful, and may
        use advertising on content pages to support hosting.
      </p>

      <h2>Tools and writing</h2>
      <p>
        The <a href="/tools/">tools section</a> contains focused utilities
        for inspecting APKs, reading crash logs, checking battery health,
        controlling network radios, viewing databases, editing properties and
        more. The <a href="/blog/">blog</a> documents how the browser-based
        ADB stack works, release notes, and Android platform changes.
      </p>

      <h2>Open source</h2>
      <p>
        The source code is available at{" "}
        <a href="https://github.com/tux-dot-fan/webadb-online" rel="nofollow">
          github.com/tux-dot-fan/webadb-online
        </a>
        . Bug reports, feature requests and pull requests are welcome through
        GitHub Issues.
      </p>

      <h2>Contact</h2>
      <p>
        For support, privacy questions or press inquiries, visit the{" "}
        <a href="/contact/">contact page</a>.
      </p>
    </article>
  );
}
