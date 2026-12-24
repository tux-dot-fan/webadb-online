import type { Metadata, Viewport } from "next";
import { SiteScripts } from "@/components/SiteScripts";
import { ConsentManager } from "@/components/ConsentManager";
import "../globals.css";
import "../xterm.css";
import "../consent.css";

const SITE_URL = "https://webadb.online";
const OG_IMAGE = `${SITE_URL}/og-image.png`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "WebADB — Run ADB fully in your browser",
    template: "%s · WebADB",
  },
  description:
    "Browser-based ADB client: full file manager, one-click APK install, multi-window terminal with saved shortcuts, instant device screenshot, live logcat, system monitor, and app manager. Connects over a USB cable — no install, no drivers.",
  applicationName: "WebADB",
  keywords: [
    "ADB",
    "Android",
    "Android Debug Bridge",
    "WebUSB",
    "USB cable",
    "USB debugging",
    "ADB over USB",
    "browser ADB",
    "web ADB",
    "APK install",
    "APK installer",
    "scrcpy alternative",
    "logcat",
    "shell",
    "terminal",
    "file manager",
    "screenshot",
    "system monitor",
    "WebADB",
    "no install",
    "no drivers",
    "online",
    "Chrome",
  ],
  authors: [{ name: "webadb.online" }],
  creator: "webadb.online",
  publisher: "webadb.online",
  alternates: {
    canonical: SITE_URL,
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    url: SITE_URL,
    title: "WebADB — Run ADB fully in your browser",
    description:
      "Browser-based ADB client: full file manager, one-click APK install, multi-window terminal with saved shortcuts, instant device screenshot, live logcat, system monitor, and app manager. Connects over a USB cable — no install, no drivers.",
    siteName: "WebADB",
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "WebADB — Run ADB fully in your browser",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "WebADB — Run ADB fully in your browser",
    description:
      "Browser-based ADB client: full file manager, one-click APK install, multi-window terminal with saved shortcuts, instant device screenshot, live logcat, system monitor, and app manager. Connects over a USB cable — no install, no drivers.",
    images: [OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  category: "Developer Tools",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Two themeColor entries (one per media query) so the browser address
  // bar / status bar matches whichever theme is active. The light variant
  // is the default; the dark variant is shown only when the user has
  // explicitly enabled the dark theme via the toolbar toggle. We don't
  // auto-honor `prefers-color-scheme: dark` because the user's previous
  // webadb.online preference is more meaningful (see ThemeToggle.tsx).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f9fc" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f17" },
  ],
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "WebADB",
  applicationCategory: "DeveloperApplication",
  applicationSubCategory: "Android Debug Bridge Client",
  operatingSystem: "Chrome OS, Windows, macOS, Linux",
  description:
    "Browser-based ADB client: full file manager, one-click APK install, multi-window terminal with saved shortcuts, instant device screenshot, live logcat, system monitor, and app manager. Connects over a USB cable — no install, no drivers.",
  url: SITE_URL,
  image: OG_IMAGE,
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  featureList: [
    "File manager (browse, upload, download, edit)",
    "One-click APK install",
    "Multi-window ADB terminal",
    "Saved shell shortcuts (commands, scripts, binaries)",
    "Instant device screenshot",
    "Live logcat stream with ANSI colors",
    "System monitor (CPU, memory, battery, storage)",
    "Installed app manager (list, launch, uninstall)",
    "Live device screencast with mouse control",
    "Two-way clipboard read and write",
    "Multi-device switching",
  ],
  browserRequirements:
    "Requires WebUSB support and a USB cable. Chromium-based browsers (Chrome, Edge, Opera) on desktop.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        {/* Theme + analytics, shared with the tools section. */}
        <SiteScripts />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>
        {children}
        <ConsentManager />
      </body>
    </html>
  );
}