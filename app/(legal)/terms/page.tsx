import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms for using WebADB Online, a free browser-based Android debugging tool.",
  alternates: { canonical: "https://webadb.online/terms/" },
};

export default function TermsPage() {
  return (
    <article>
      <h1>Terms of Service</h1>
      <p className="legal-meta">Last updated: December 24, 2026</p>

      <p>
        These terms govern your use of webadb.online and its tools (the
        “Service”). By using the Service, you agree to these terms. If you do
        not agree, do not use the Service.
      </p>

      <h2>1. What the Service is</h2>
      <p>
        WebADB is a free, browser-based interface to Android Debug Bridge
        (ADB). It runs in your browser and communicates with an Android device
        you connect over USB. The Service is provided for developers,
        testers, and people working with devices they own or are authorized
        to use.
      </p>

      <h2>2. Acceptable use</h2>
      <p>You agree to use the Service only in lawful ways and only on devices you own or have permission to access. You must not:</p>
      <ul>
        <li>use the Service to access a device or data without authorization;</li>
        <li>use it to distribute malware, interfere with networks, or bypass security controls on systems you do not control;</li>
        <li>use it to violate another person’s privacy or intellectual property rights;</li>
        <li>attempt to disrupt, overload, or abuse the website or its hosting provider; or</li>
        <li>misrepresent the Service as your own or remove attribution from open-source components.</li>
      </ul>
      <p>
        Features such as the shell, app manager, identity editor and
        bootloader-related tools can change a device. You are responsible for
        understanding those changes and for keeping appropriate backups.
      </p>

      <h2>3. Third-party software and services</h2>
      <p>
        WebADB uses open-source libraries, including ya-webadb, and may load
        third-party services such as Google Analytics, PostHog and, if
        enabled, Google AdSense. Those components are governed by their own
        licenses and terms. The Service is not endorsed by Google, Android,
        or the maintainers of those projects.
      </p>

      <h2>4. No warranty</h2>
      <p>
        The Service is provided “as is” and “as available”, without warranties
        of any kind, whether express or implied, including warranties of
        merchantability, fitness for a particular purpose, and
        non-infringement. We do not warrant that the Service will be
        uninterrupted, error-free, or compatible with every device, browser
        or Android version.
      </p>
      <p>
        You use the Service at your own risk. Device commands, app
        uninstalls, property changes and identity changes can cause data loss
        or make a device require service. Always confirm you have a backup
        before making destructive changes.
      </p>

      <h2>5. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by law, WebADB and its contributors
        will not be liable for any indirect, incidental, special,
        consequential or punitive damages, or for any loss of data, device
        availability, revenue or profits, arising out of or related to your
        use of the Service.
      </p>

      <h2>6. Open-source content</h2>
      <p>
        The WebADB source code is available on{" "}
        <a href="https://github.com/tux-dot-fan/webadb-online" rel="nofollow">
          GitHub
        </a>
        . Your use of the source code is subject to the licenses included in
        that repository. Blog posts and documentation are provided for
        general information and may become out of date.
      </p>

      <h2>7. Privacy</h2>
      <p>
        Our <a href="/privacy/">Privacy Policy</a> and{" "}
        <a href="/cookies/">Cookie Policy</a> explain how information is
        processed. They are part of these terms.
      </p>

      <h2>8. Changes and termination</h2>
      <p>
        We may modify, suspend or discontinue the Service at any time. We may
        update these terms; the date above shows the latest revision.
        Continued use after a change means you accept the updated terms.
      </p>

      <h2>9. Contact</h2>
      <p>
        Questions about these terms can be sent through the{" "}
        <a href="/contact/">contact page</a>.
      </p>
    </article>
  );
}
