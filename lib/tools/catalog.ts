/**
 * Locale-independent catalog of well-known preinstalled ("bloatware")
 * packages.
 *
 * The package IDs, their tier and their vendor are facts about Android,
 * not about a language — so they live here, once, and every locale
 * reuses them. Only the human-readable *note* (what the package does
 * and why it is safe or not to remove) is translated, and those live in
 * `content/<locale>.ts`.
 *
 * The tiers mirror the vocabulary that the debloat community already
 * uses (Universal Android Debloater and friends), because a user who
 * has read a "Recommended / Advanced / Expert / Unsafe" list elsewhere
 * should not have to learn a new one here:
 *
 *   recommended — Bloat, ads, telemetry, preinstalled third-party apps.
 *                 Removing them is safe for almost everyone.
 *   advanced    — A real feature you might use. The note says what
 *                 breaks, so you can decide.
 *   expert      — Removing it affects the system in ways that are hard
 *                 to undo (an app store, DRM, a sync service).
 *   never       — Core system machinery. Removing these can bootloop
 *                 the phone. The tool refuses to offer them.
 */
export type PackageTier = "recommended" | "advanced" | "expert" | "never";

export type PackageVendor =
  | "android"
  | "google"
  | "meta"
  | "microsoft"
  | "samsung"
  | "xiaomi"
  | "huawei"
  | "oppo"
  | "vivo"
  | "amazon"
  | "netflix";

export interface CatalogEntry {
  /** The Android package name, e.g. `com.facebook.system`. */
  readonly id: string;
  /** The app's name as it appears in the launcher. Not translated. */
  readonly label: string;
  /** Safety tier. */
  readonly tier: PackageTier;
  /** Who shipped it. */
  readonly vendor: PackageVendor;
}

/**
 * Every package the tool knows about.
 *
 * The list is deliberately conservative: it contains packages that
 * millions of phones actually ship with, and nothing that a phone
 * would miss after a factory reset. Anything not on this list is still
 * removable — it simply shows up as "not in our catalog", with a
 * warning, instead of a safety grade.
 */
export const CATALOG: readonly CatalogEntry[] = [
  // ── Google & Android core apps ──────────────────────────────────────
  {
    id: "com.google.android.googlequicksearchbox",
    label: "Google search widget",
    tier: "recommended",
    vendor: "google",
  },
  {
    id: "com.android.printspooler",
    label: "Print Spooler",
    tier: "recommended",
    vendor: "android",
  },
  {
    id: "com.google.android.apps.messaging",
    label: "Messages",
    tier: "recommended",
    vendor: "google",
  },
  {
    id: "com.google.android.apps.docs",
    label: "Docs, Sheets & Slides",
    tier: "advanced",
    vendor: "google",
  },
  {
    id: "com.google.android.apps.photos",
    label: "Photos",
    tier: "advanced",
    vendor: "google",
  },
  {
    id: "com.google.android.apps.maps",
    label: "Maps",
    tier: "advanced",
    vendor: "google",
  },
  {
    id: "com.google.android.youtube",
    label: "YouTube",
    tier: "advanced",
    vendor: "google",
  },
  {
    id: "com.android.chrome",
    label: "Chrome",
    tier: "advanced",
    vendor: "google",
  },
  {
    id: "com.android.vending",
    label: "Google Play Store",
    tier: "expert",
    vendor: "google",
  },
  {
    id: "com.google.android.gms",
    label: "Google Play services",
    tier: "never",
    vendor: "google",
  },
  {
    id: "com.google.android.gsf",
    label: "Google Services Framework",
    tier: "never",
    vendor: "google",
  },

  // ── Meta / Facebook system components ───────────────────────────────
  {
    id: "com.facebook.system",
    label: "Facebook system services",
    tier: "recommended",
    vendor: "meta",
  },
  {
    id: "com.facebook.appmanager",
    label: "Facebook App Manager",
    tier: "recommended",
    vendor: "meta",
  },
  {
    id: "com.facebook.services",
    label: "Facebook services",
    tier: "recommended",
    vendor: "meta",
  },
  {
    id: "com.facebook.katana",
    label: "Facebook",
    tier: "expert",
    vendor: "meta",
  },

  // ── Microsoft & streaming preinstalls ────────────────────────────────
  {
    id: "com.microsoft.skydrive",
    label: "OneDrive",
    tier: "recommended",
    vendor: "microsoft",
  },
  {
    id: "com.microsoft.office.officehubrow",
    label: "Office Hub",
    tier: "recommended",
    vendor: "microsoft",
  },
  {
    id: "com.microsoft.office.outlook",
    label: "Outlook",
    tier: "advanced",
    vendor: "microsoft",
  },
  {
    id: "com.microsoft.emmx",
    label: "Outlook (mobile)",
    tier: "advanced",
    vendor: "microsoft",
  },
  {
    id: "com.amazon.mShop.android.shopping",
    label: "Amazon Shopping",
    tier: "advanced",
    vendor: "amazon",
  },
  {
    id: "com.netflix.mediaclient",
    label: "Netflix",
    tier: "advanced",
    vendor: "netflix",
  },

  // ── Samsung One UI ──────────────────────────────────────────────────
  {
    id: "com.samsung.android.bixby.agent",
    label: "Bixby",
    tier: "advanced",
    vendor: "samsung",
  },
  {
    id: "com.samsung.android.bixby.wakeup",
    label: "Bixby wake-up",
    tier: "recommended",
    vendor: "samsung",
  },
  {
    id: "com.samsung.android.bixbyvision.framework",
    label: "Bixby Vision",
    tier: "recommended",
    vendor: "samsung",
  },
  {
    id: "com.samsung.android.visionintelligence",
    label: "Vision Intelligence",
    tier: "recommended",
    vendor: "samsung",
  },
  {
    id: "com.samsung.android.app.spage",
    label: "Samsung Free",
    tier: "recommended",
    vendor: "samsung",
  },
  {
    id: "com.samsung.android.game.gamehome",
    label: "Game Launcher",
    tier: "recommended",
    vendor: "samsung",
  },
  {
    id: "com.samsung.android.game.gos",
    label: "Game Optimizing Service",
    tier: "recommended",
    vendor: "samsung",
  },
  {
    id: "com.samsung.android.game.glf",
    label: "Game Plugins",
    tier: "recommended",
    vendor: "samsung",
  },
  {
    id: "com.samsung.android.app.tips",
    label: "Tips",
    tier: "recommended",
    vendor: "samsung",
  },
  {
    id: "com.samsung.android.spayfw",
    label: "Samsung Pay framework",
    tier: "recommended",
    vendor: "samsung",
  },
  {
    id: "com.sec.android.easyMover.Agent",
    label: "Smart Switch",
    tier: "recommended",
    vendor: "samsung",
  },
  {
    id: "com.mygalaxy",
    label: "My Galaxy",
    tier: "recommended",
    vendor: "samsung",
  },
  {
    id: "com.sec.android.app.samsungapps",
    label: "Galaxy Store",
    tier: "expert",
    vendor: "samsung",
  },

  // ── Xiaomi MIUI / HyperOS ───────────────────────────────────────────
  {
    id: "com.miui.analytics",
    label: "Mi Analytics",
    tier: "recommended",
    vendor: "xiaomi",
  },
  {
    id: "com.miui.msa.global",
    label: "MIUI System Ads",
    tier: "recommended",
    vendor: "xiaomi",
  },
  {
    id: "com.miui.bugreport",
    label: "Bug report",
    tier: "recommended",
    vendor: "xiaomi",
  },
  {
    id: "com.miui.systemAdSolution",
    label: "MIUI ad solution",
    tier: "recommended",
    vendor: "xiaomi",
  },
  {
    id: "com.xiaomi.citadservice",
    label: "Xiaomi ad service",
    tier: "recommended",
    vendor: "xiaomi",
  },
  {
    id: "com.miui.personalassistant",
    label: "Personal assistant",
    tier: "recommended",
    vendor: "xiaomi",
  },
  {
    id: "com.xiaomi.joyose",
    label: "Joyose ads",
    tier: "recommended",
    vendor: "xiaomi",
  },
  {
    id: "com.miui.hybrid",
    label: "Quick apps",
    tier: "recommended",
    vendor: "xiaomi",
  },
  {
    id: "com.miui.yellowpage",
    label: "Yellow Page",
    tier: "recommended",
    vendor: "xiaomi",
  },
  {
    id: "com.xiaomi.mipicks",
    label: "GetApps",
    tier: "recommended",
    vendor: "xiaomi",
  },
  {
    id: "com.miui.player",
    label: "Mi Music",
    tier: "advanced",
    vendor: "xiaomi",
  },
  {
    id: "com.miui.video",
    label: "Mi Video",
    tier: "advanced",
    vendor: "xiaomi",
  },
  {
    id: "com.miui.browser",
    label: "Mi Browser",
    tier: "advanced",
    vendor: "xiaomi",
  },
  {
    id: "com.miui.voiceassist",
    label: "Voice assistant",
    tier: "advanced",
    vendor: "xiaomi",
  },
  {
    id: "com.xiaomi.market",
    label: "Mi App Store",
    tier: "expert",
    vendor: "xiaomi",
  },

  // ── Huawei EMUI / HarmonyOS ─────────────────────────────────────────
  {
    id: "com.huawei.gamecenter",
    label: "GameCenter",
    tier: "recommended",
    vendor: "huawei",
  },
  {
    id: "com.huawei.android.hwid",
    label: "Huawei ID",
    tier: "recommended",
    vendor: "huawei",
  },
  {
    id: "com.huawei.browser",
    label: "Huawei Browser",
    tier: "advanced",
    vendor: "huawei",
  },
  {
    id: "com.hicloud.android.clone",
    label: "Phone Clone",
    tier: "advanced",
    vendor: "huawei",
  },
  {
    id: "com.huawei.appmarket",
    label: "AppGallery",
    tier: "expert",
    vendor: "huawei",
  },

  // ── OPPO / realme / OnePlus ─────────────────────────────────────────
  {
    id: "com.coloros.browser",
    label: "ColorOS Browser",
    tier: "advanced",
    vendor: "oppo",
  },
  {
    id: "com.oppo.market",
    label: "OPPO App Market",
    tier: "expert",
    vendor: "oppo",
  },
  {
    id: "com.heytap.market",
    label: "App Market",
    tier: "expert",
    vendor: "oppo",
  },

  // ── vivo / iQOO ─────────────────────────────────────────────────────
  {
    id: "com.vivo.game",
    label: "Vivo Game Center",
    tier: "recommended",
    vendor: "vivo",
  },
  {
    id: "com.vivo.browser",
    label: "Vivo Browser",
    tier: "advanced",
    vendor: "vivo",
  },
  {
    id: "com.bbk.appmanager",
    label: "Vivo App Store",
    tier: "expert",
    vendor: "vivo",
  },

  // ── Core Android machinery — never remove these ─────────────────────
  {
    id: "com.android.systemui",
    label: "System UI",
    tier: "never",
    vendor: "android",
  },
  {
    id: "com.android.settings",
    label: "Settings",
    tier: "never",
    vendor: "android",
  },
  {
    id: "com.android.launcher3",
    label: "Home screen",
    tier: "never",
    vendor: "android",
  },
  {
    id: "com.android.launcher",
    label: "Home screen",
    tier: "never",
    vendor: "android",
  },
  {
    id: "com.android.phone",
    label: "Phone",
    tier: "never",
    vendor: "android",
  },
  {
    id: "com.android.server.telecom",
    label: "Telephony",
    tier: "never",
    vendor: "android",
  },
  {
    id: "com.android.shell",
    label: "Shell",
    tier: "never",
    vendor: "android",
  },
  {
    id: "com.android.providers.telephony",
    label: "Telephony provider",
    tier: "never",
    vendor: "android",
  },
  {
    id: "com.android.location.fused",
    label: "Location services",
    tier: "never",
    vendor: "android",
  },
  {
    id: "com.android.emergency",
    label: "Emergency info",
    tier: "never",
    vendor: "android",
  },
  {
    id: "com.android.bluetooth",
    label: "Bluetooth",
    tier: "expert",
    vendor: "android",
  },
  {
    id: "com.android.bips",
    label: "Printing (BIPS)",
    tier: "expert",
    vendor: "android",
  },
  {
    id: "com.android.simapp",
    label: "SIM manager",
    tier: "expert",
    vendor: "android",
  },
  {
    id: "com.android.bookmarkprovider",
    label: "Bookmarks",
    tier: "recommended",
    vendor: "android",
  },
  {
    id: "com.android.wallpaper.livepicker",
    label: "Wallpaper picker",
    tier: "recommended",
    vendor: "android",
  },
  {
    id: "com.android.virtualization.terminal",
    label: "Terminal",
    tier: "recommended",
    vendor: "android",
  },
  {
    id: "com.android.role.notes.enabled",
    label: "Notes role",
    tier: "recommended",
    vendor: "android",
  },
];

/** Fast lookup by package id. */
export const CATALOG_BY_ID: ReadonlyMap<string, CatalogEntry> = new Map(
  CATALOG.map((e) => [e.id, e]),
);

/** The tiers, in the order they are presented. */
export const TIER_ORDER: readonly PackageTier[] = [
  "recommended",
  "advanced",
  "expert",
  "never",
];
