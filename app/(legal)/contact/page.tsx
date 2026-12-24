import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Report a bug, request a feature, or contact the WebADB Online project about privacy or policy questions.",
  alternates: { canonical: "https://webadb.online/contact/" },
};

export default function ContactPage() {
  return (
    <article>
      <h1>Contact</h1>
      <p className="legal-meta">Last updated: December 24, 2026</p>

      <p>
        WebADB is an open-source project. The primary support and contact
        channel is the GitHub Issues tracker.
      </p>

      <div className="legal-note">
        <p>
          <strong>
            <a
              href="https://github.com/tux-dot-fan/webadb-online/issues"
              rel="nofollow"
            >
              Open an issue on GitHub →
            </a>
          </strong>
        </p>
        <p>
          Use this for bug reports, feature requests, documentation fixes,
          privacy questions and policy questions.
        </p>
      </div>

      <h2>What to include</h2>
      <ul>
        <li>the browser and version you are using;</li>
        <li>your Android version and phone model, if relevant;</li>
        <li>the page or tool you were using;</li>
        <li>what you expected and what happened; and</li>
        <li>any error message or screenshot that does not contain personal data.</li>
      </ul>

      <h2>Privacy and sensitive requests</h2>
      <p>
        GitHub Issues are public. Do not post personal information, account
        credentials, serial numbers or sensitive device data in an issue. If
        your request is sensitive, open a short issue saying that you need a
        private contact channel and we will follow up.
      </p>

      <h2>Security</h2>
      <p>
        If you find a security issue, avoid publishing exploit details in a
        public issue before the project has had a chance to respond. A short
        issue noting that you have a security report is enough to start a
        private conversation.
      </p>

      <h2>Project links</h2>
      <ul>
        <li>
          <a href="https://github.com/tux-dot-fan/webadb-online" rel="nofollow">
            Source code on GitHub
          </a>
        </li>
        <li>
          <a href="https://github.com/tux-dot-fan/webadb-online/issues" rel="nofollow">
            Issues tracker
          </a>
        </li>
        <li>
          <a href="/about/">About WebADB</a>
        </li>
        <li>
          <a href="/privacy/">Privacy Policy</a>
        </li>
        <li>
          <a href="/cookies/">Cookie Policy</a>
        </li>
      </ul>

      <p>
        WebADB is maintained by contributors to the open-source project. We
        aim to respond to issues as time permits; there is no guaranteed
        support SLA.
      </p>
    </article>
  );
}
