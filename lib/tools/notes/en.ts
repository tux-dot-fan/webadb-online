/**
 * English notes for the catalog entries in `lib/tools/catalog.ts`.
 *
 * One line per package: what it is, and what removing it costs you.
 * The key is the package id — `lib/tools/notes/index.ts` asserts that
 * every locale covers exactly the same set of ids, so a package can
 * never be added to the catalog without a note in every language.
 */
export const NOTES: Record<string, string> = {
  // ── Google & Android core apps ──────────────────────────────────────
  "com.google.android.googlequicksearchbox":
    "The Google search bar and voice-search shortcut.",
  "com.android.printspooler":
    "Print spooler. Only matters if you print from the phone.",
  "com.google.android.apps.messaging":
    "Google Messages. The SMS app itself lives in the system image.",
  "com.google.android.apps.docs":
    "Google Docs, Sheets and Slides. Reinstallable from the Play Store.",
  "com.google.android.apps.photos":
    "Google Photos, the gallery and editor. Reinstallable from the Play Store.",
  "com.google.android.apps.maps":
    "Google Maps, including offline maps and location history.",
  "com.google.android.youtube":
    "The YouTube app. Reinstallable from the Play Store.",
  "com.android.chrome":
    "Google Chrome. Install another browser first if you remove it.",
  "com.android.vending":
    "The Google Play Store. Without it you cannot update or install anything.",
  "com.google.android.gms":
    "Google Play services. Half of Android talks to it. Do not remove.",
  "com.google.android.gsf":
    "Google Services Framework, the account and sync backbone. Do not remove.",

  // ── Meta / Facebook system components ───────────────────────────────
  "com.facebook.system":
    "Facebook's background service. It keeps reinstalling Facebook for you.",
  "com.facebook.appmanager":
    "Facebook's app installer. It silently puts Facebook back on the phone.",
  "com.facebook.services":
    "Facebook telemetry and crash reporting. Safe to go.",
  "com.facebook.katana":
    "Facebook itself. You can still reinstall it from the Play Store.",

  // ── Microsoft & streaming preinstalls ────────────────────────────────
  "com.microsoft.skydrive":
    "OneDrive, the Microsoft cloud storage client.",
  "com.microsoft.office.officehubrow":
    "The Office launcher row that shows up on the home screen.",
  "com.microsoft.office.outlook":
    "Outlook mail and calendar. Reinstallable from the Play Store.",
  "com.microsoft.emmx":
    "The older Outlook app. If you use the new one, you can drop this.",
  "com.amazon.mShop.android.shopping":
    "The Amazon Shopping app. Reinstallable from the Play Store.",
  "com.netflix.mediaclient":
    "Netflix. Reinstallable from the Play Store.",

  // ── Samsung One UI ──────────────────────────────────────────────────
  "com.samsung.android.bixby.agent":
    "Bixby, the voice assistant. Also answers the side button by default.",
  "com.samsung.android.bixby.wakeup":
    "Bixby's wake-up service — the thing that listens for “Hey Bixby”.",
  "com.samsung.android.bixbyvision.framework":
    "Bixby Vision, the camera overlay that reads QR codes and objects.",
  "com.samsung.android.visionintelligence":
    "Vision Intelligence, the newer name for Bixby Vision.",
  "com.samsung.android.app.spage":
    "Samsung Free, the news and social feed. Pure ads.",
  "com.samsung.android.game.gamehome":
    "Game Launcher, the gaming sidebar and its ads.",
  "com.samsung.android.game.gos":
    "Game Optimizing Service — the performance tweaks for games.",
  "com.samsung.android.game.glf":
    "Game Plugins, the framework Game Launcher runs on.",
  "com.samsung.android.app.tips":
    "Tips, the preloaded help content.",
  "com.samsung.android.spayfw":
    "The Samsung Pay framework. Harmless without Samsung Pay.",
  "com.sec.android.easyMover.Agent":
    "Smart Switch, the phone-to-phone transfer tool.",
  "com.mygalaxy":
    "My Galaxy, the Samsung account and rewards app.",
  "com.sec.android.app.samsungapps":
    "The Galaxy Store. You lose Samsung's own app updates without it.",

  // ── Xiaomi MIUI / HyperOS ───────────────────────────────────────────
  "com.miui.analytics":
    "Mi Analytics — usage tracking for Xiaomi. The first thing to remove.",
  "com.miui.msa.global":
    "MSA, the MIUI System Ads service. Ships ads in every app.",
  "com.miui.bugreport":
    "The bug-report uploader Xiaomi sends diagnostics through.",
  "com.miui.systemAdSolution":
    "The ad delivery component behind MIUI's ad placements.",
  "com.xiaomi.citadservice":
    "Xiaomi's ad service, used by system apps to show ads.",
  "com.miui.personalassistant":
    "The assistant feed on the home screen — shortcuts and ads.",
  "com.xiaomi.joyose":
    "Joyose, Xiaomi's push and analytics framework.",
  "com.miui.hybrid":
    "Quick apps, the mini-apps MIUI can launch without installing.",
  "com.miui.yellowpage":
    "Yellow Page, the local business directory.",
  "com.xiaomi.mipicks":
    "GetApps, Xiaomi's app store. Needed if you install from there.",
  "com.miui.player":
    "Mi Music. Reinstallable from the Play Store.",
  "com.miui.video":
    "Mi Video. Reinstallable from the Play Store.",
  "com.miui.browser":
    "Mi Browser. Install another browser first if you remove it.",
  "com.miui.voiceassist":
    "The MIUI voice assistant.",
  "com.xiaomi.market":
    "The Mi App Store. Without it you cannot update Xiaomi's own apps.",

  // ── Huawei EMUI / HarmonyOS ─────────────────────────────────────────
  "com.huawei.gamecenter":
    "GameCenter, Huawei's game launcher and cloud gaming client.",
  "com.huawei.android.hwid":
    "Huawei ID, the account service behind AppGallery and cloud features.",
  "com.huawei.browser":
    "Huawei Browser. Reinstallable from the Play Store.",
  "com.hicloud.android.clone":
    "Phone Clone, the Huawei phone-to-phone transfer app.",
  "com.huawei.appmarket":
    "AppGallery, Huawei's app store. Without it you cannot update Huawei apps.",

  // ── OPPO / realme / OnePlus ─────────────────────────────────────────
  "com.coloros.browser":
    "The ColorOS Browser. Reinstallable from the Play Store.",
  "com.oppo.market":
    "The OPPO App Market. Needed if you install from there.",
  "com.heytap.market":
    "The App Market on newer OPPO, realme and OnePlus phones.",

  // ── vivo / iQOO ─────────────────────────────────────────────────────
  "com.vivo.game":
    "Vivo Game Center, the gaming sidebar.",
  "com.vivo.browser":
    "Vivo Browser. Reinstallable from the Play Store.",
  "com.bbk.appmanager":
    "The Vivo App Store. Needed if you install from there.",

  // ── Core Android machinery ──────────────────────────────────────────
  "com.android.systemui":
    "System UI — the status bar, notifications and quick settings. Never remove.",
  "com.android.settings":
    "Settings. Removing it locks you out of the phone.",
  "com.android.launcher3":
    "The home screen. Removing it leaves you with no way to launch apps.",
  "com.android.launcher":
    "The home screen on some Android versions.",
  "com.android.phone":
    "The dialer and the phone app.",
  "com.android.server.telecom":
    "Telecom, the service behind calls and carrier features.",
  "com.android.shell":
    "The shell user. Removing it kills ADB itself.",
  "com.android.providers.telephony":
    "The telephony provider — contacts and call history storage.",
  "com.android.location.fused":
    "Fused location provider. GPS and everything location-based stops working.",
  "com.android.emergency":
    "Emergency info and the emergency call handler.",
  "com.android.bluetooth":
    "Bluetooth. Pairing and your audio devices stop working.",
  "com.android.bips":
    "The print system. Only matters if you print from the phone.",
  "com.android.simapp":
    "The SIM manager, used to set up a new SIM.",
  "com.android.bookmarkprovider":
    "The browser bookmark provider.",
  "com.android.wallpaper.livepicker":
    "The live wallpaper picker.",
  "com.android.virtualization.terminal":
    "The terminal app some Android builds ship with.",
  "com.android.role.notes.enabled":
    "The notes role handler used by the stock notes app.",
};
