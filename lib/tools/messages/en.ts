import type { ToolsMessages } from "./types";

/**
 * English source copy for the tools section.
 *
 * English is the reference implementation: the Chinese and Japanese
 * files are typed as `ToolsMessages`, so a missing or renamed string
 * here breaks their compilation.
 */
export const en: ToolsMessages = {
  index: {
    metaTitle: "WebADB Tools",
    metaDescription:
      "Single-purpose web tools for your Android phone. Each one runs entirely in your browser, talks to your device over USB, and needs no install and no account.",
    title: "Tools that do one thing, properly",
    lead: "WebADB is the whole ADB client. These are the small jobs that deserve their own page: one problem, one screen, and an answer you can act on without reading a forum thread first.",
    listHeading: "Available tools",
    toolName: "Uninstall preinstalled apps",
    toolSummary:
      "See what your phone shipped with, what each app actually does, and remove the bloatware without rooting and without bricking anything.",
    openTool: "Open the tool",
    moreHeading: "More tools are on the way",
    moreBody:
      "This section exists because some jobs are too small for the main app and too fiddly for a search result. Each tool gets its own URL, its own documentation and its own language.",
    promises: [
      {
        title: "Nothing to install",
        body: "No app, no driver, no adb binary. The tool runs in the tab you already have open.",
      },
      {
        title: "Your device stays yours",
        body: "Commands run straight to the phone over USB. The page has no backend and stores nothing about your device.",
      },
      {
        title: "Explained before it happens",
        body: "Every action says exactly which command it will run and how to undo it. Nothing is removed silently.",
      },
    ],
  },
  uninstall: {
    metaTitle: "Uninstall Preinstalled Apps",
    metaDescription:
      "Remove the apps your Android phone came with, safely. See what each preinstalled app does, pick the bloatware, and uninstall it for your user profile without root — fully reversible.",
    title: "Uninstall the apps your phone came with",
    lead: "Most phones ship with a dozen apps you never installed: a carrier store, a second browser, three games, a video player you have never opened. This tool shows you exactly what is on the device, explains what each app does, and removes the ones you do not want.",
    promise:
      "Everything runs over USB in this tab. No root, no recovery image, and every removal can be undone.",
    badges: {
      noRoot: "No root",
      reversible: "Reversible",
      noInstall: "Nothing to install",
      onDevice: "Runs on your device",
    },
    how: {
      heading: "How it works",
      lead: "Three steps, and the first one is the only one that needs anything from you.",
      steps: [
        {
          title: "Plug the phone in and enable USB debugging",
          body: "Turn on Developer options → USB debugging on the phone, then connect the cable. The phone asks you to trust this computer the first time — tap Allow and tick “Always allow”.",
        },
        {
          title: "Let the tool read the package list",
          body: "The tool asks the device for the list of installed packages and the path each one lives at. A read-only command, and it happens entirely on your phone.",
        },
        {
          title: "Pick what goes, and remove it",
          body: "Packages you recognise are labelled with what they do. Choose the ones you want gone and the tool uninstalls them for your user profile — the phone keeps working, and you can put any of them back.",
        },
      ],
    },
    scanner: {
      heading: "Scan your phone",
      lead: "Connect a device to list what is actually installed on it. The list is filtered to the packages that ship with the system image, because those are the ones this tool is about.",
      connect: "Connect phone",
      connecting: "Waiting for device…",
      disconnect: "Disconnect",
      scan: "Scan preinstalled apps",
      scanning: "Reading package list…",
      modeLabel: "What to do with the selected packages",
      modeRemove: "Uninstall for my profile",
      modeDisable: "Disable",
      modeHint: "Uninstall hides the app from the launcher and stops it running; the system copy stays on the device, so it can be restored. Disable stops the app from running but keeps its icon and data. Both are reversible.",
      apply: "Apply to selection",
      clear: "Clear selection",
      selectSafe: "Select the safe ones",
      listHeading: "Preinstalled packages found on your device",
      emptyDevice:
        "Nothing matched. That usually means the phone has not finished setting up, or the package list is not readable over this connection.",
      unknownPackage: "Not in our list — you need to know what it is before removing it.",
      neverHeading: "Do not touch these",
      neverLead:
        "These are the packages the system itself depends on. Removing them can stop the phone booting, so this tool will not offer them for removal.",
      resultsHeading: "What just happened",
      undoHeading: "Put things back",
      restore: "Restore",
      restoreAll: "Restore all",
      selected: "{count} selected",
      found: "{count} preinstalled",
      ok: "done",
      failed: "failed",
      notOffered: "not offered",
      unsupported:
        "This browser cannot talk to USB devices. Use Chrome, Edge or Opera on a desktop computer.",
      connectFailed: "Could not connect to the phone.",
      privacyNote:
        "No package name, device serial or personal detail is ever sent anywhere. The page has no backend at all.",
      removeOne: "Remove",
      disableOne: "Disable",
      confirmRemove: "Remove for sure?",
      confirmDisable: "Disable for sure?",
      cancel: "Cancel",
      working: "Working…",
      sizeLabel: "APK size",
      totalSize: "APK size of all {count}: {size}",
      sizeLoading: "measuring…",
      sizeUnknown: "unknown",
      searchPlaceholder: "Filter this phone's packages",
      filterAll: "Every tier",
      noMatch: "Nothing on this phone matches that filter.",
      progress: "Working: {done} of {total}",
      bulkRemove: "Remove all safe ones",
      changedSummary: "Changed {count} · APK size {size}",
      choosing:
        "Chrome is showing a list of USB devices. Pick your phone there.",
      choosingSlow:
        "No list? The dialog may be behind this window, or Chrome blocked it. Press Esc to close it, then click the button again.",
      checklistTitle: "If the phone does not appear in that list",
      checklist: [
        "Turn on USB debugging: Settings → About phone → tap Build number seven times, then Developer options → USB debugging.",
        "Xiaomi / HyperOS: also turn on “USB debugging (Security settings)” — the normal one alone is not enough.",
        "Change the USB mode on the phone from “Charging only” to “File transfer / MTP”.",
        "Unlock the phone and tap “Allow” on the “Allow USB debugging?” prompt; tick “Always allow from this computer”.",
        "Use a data cable, in a port on the computer itself rather than a hub. A charge-only cable looks identical and never works.",
        "If the phone is already open in another tab, close that tab — the USB interface can only be held by one page.",
      ],
      retry: "Try again",
      reconnecting: "Reconnecting to the phone…",
      honestNote:
        "The figure above is the APK size. Removing for the current user frees the app's data and any update downloaded since it shipped; the original APK stays on the read-only system partition — which is exactly what makes the one-click restore work.",
    },
    operations: {
      heading: "What “uninstall” actually does",
      lead: "Android gives you several ways to get rid of a preinstalled app, and they differ in what they touch and in how hard they are to undo. The tool uses the first one.",
      columns: {
        operation: "Operation",
        command: "Command",
        effect: "What it touches",
        reverse: "How to undo it",
      },
      offered: "What this tool does",
      notOffered: "Not offered here",
      rows: [
        {
          name: "Uninstall for your user profile",
          command: "pm uninstall --user 0 <package>",
          effect:
            "Removes the app for the current user only. The APK stays in the read-only system partition, the phone keeps working, and other users of the device are unaffected.",
          reverse:
            "pm install-existing --user 0 <package> — the app comes back with its original icon and permissions.",
          offered: true,
        },
        {
          name: "Disable the package",
          command: "pm disable-user --user 0 <package>",
          effect:
            "The package stays installed and keeps its data, but the system refuses to launch it. The safest option, and the easiest to undo.",
          reverse: "pm enable <package>",
          offered: true,
        },
        {
          name: "Delete the system APK",
          command: "pm uninstall <package> (as root)",
          effect:
            "Actually removes the file from the system partition. Needs a rooted phone, breaks signature checks, and is not what this tool does.",
          reverse:
            "Only by reinstalling the firmware. On most phones this is a one-way door.",
          offered: false,
        },
        {
          name: "Factory reset",
          command: "pm clear-user-data / recovery wipe",
          effect:
            "Removes every app and every file you have added. A sledgehammer for a mosquito.",
          reverse: "Nothing — you start from scratch.",
          offered: false,
        },
      ],
      footnote:
        "A major Android update replaces the system partition and can bring removed apps back. That is out of your hands either way, and it is one more reason to uninstall rather than delete.",
    },
    tiers: {
      heading: "How the tool grades each app",
      lead: "Not every preinstalled app deserves the same treatment. The grades below are the same ones the wider debloat community uses, so this list lines up with what you have read elsewhere.",
      items: [
        {
          name: "Safe to remove",
          description:
            "Bloat, trial games, ad networks, partner apps and carrier extras. Nothing else on the phone depends on them.",
          consequence:
            "Removing these is unlikely to change anything you use. It frees the storage and stops the background traffic.",
        },
        {
          name: "Use with care",
          description:
            "A real feature you might use: a game, a cloud suite, a carrier app you rely on, a manufacturer's assistant.",
          consequence:
            "Removing it costs you that feature. Read what the app does before you decide.",
        },
        {
          name: "Experts only",
          description:
            "Removing it changes the system in ways that are hard to walk back — an app store, a licence check, a sync service the phone uses for backup.",
          consequence:
            "You are choosing to break a feature on purpose. Make sure you know which one.",
        },
        {
          name: "Never remove",
          description:
            "Core system machinery: the launcher, the telephony provider, Bluetooth, the emergency-info app. The phone needs these to boot and to make calls.",
          consequence:
            "Removing these can leave the phone unable to boot. The tool refuses to offer them.",
        },
      ],
    },
    catalog: {
      heading: "What these packages usually are",
      lead: "The list below is what the tool recognises. If an app on your phone is not in it, the tool says so rather than guessing — an unknown package gets no safety grade at all.",
      table: {
        app: "App",
        package: "Package",
        tier: "Safety",
        note: "What it is",
        searchLabel: "Search the list",
        searchPlaceholder: "Facebook, browser, game…",
        tierLabel: "Filter by safety",
        allTiers: "All",
        empty: "Nothing in the list matches that search.",
        count: "{count} of {total} packages shown",
      },
    },
    never: {
      heading: "The packages this tool will not remove",
      lead: "These sit in the system partition because the operating system needs them. Removing any one of them risks a phone that will not boot — so they are listed here for reference and greyed out in the scanner.",
    },
    faq: {
      heading: "Questions people actually ask",
      lead: "The short answers, without the forum thread.",
      items: [
        {
          q: "Do I need to root my phone?",
          a: "No. Uninstalling for your user profile is a normal, unprivileged operation — the phone asks you to allow it, the same way it asks for anything else over ADB. Root is only needed to delete the system APK itself, which this tool does not do.",
        },
        {
          q: "Will removing an app break my phone?",
          a: "Not if it is one of the apps the tool grades as safe. The packages that can stop a phone booting — the launcher, the telephony provider, the emergency-info app — are never offered for removal at all.",
        },
        {
          q: "Can I undo it?",
          a: "Yes. Uninstalling for your profile leaves the APK in the system partition, so the app can be restored with a single command and comes back exactly as it was. Disabling is undone the same way.",
        },
        {
          q: "Does it free up storage?",
          a: "Partly. The system copy of the APK stays on the read-only partition — it was never taking your storage. What you get back is the app's data in /data, plus a quieter phone: no background sync, no ad network waking up every hour.",
        },
        {
          q: "Will a system update bring the apps back?",
          a: "A major Android update replaces the system partition wholesale, so removed apps can reappear in a new version. That happens whether or not you removed anything. Minor updates generally leave them alone.",
        },
        {
          q: "Is it safe to remove my phone's own app store?",
          a: "Only if you never install anything else. Removing the store is possible and reversible, but you lose the easy way to put apps back, so the tool grades it for experts rather than safe.",
        },
        {
          q: "Will you see what is on my phone?",
          a: "Only the package list, and only in your browser tab. The tool has no backend and no analytics on package names — the page cannot send your data anywhere even if it wanted to.",
        },
        {
          q: "Do I need a cable, or does this work over Wi-Fi?",
          a: "A USB cable, because the tool connects over WebUSB. WebADB's main app can also enable wireless debugging, but this tool deliberately sticks to the USB path: it is the one that needs nothing set up on the phone first.",
        },
      ],
    },
    closing: {
      heading: "Ready when you are",
      body: "Plug in the phone, enable USB debugging and press the button. You will see the full list before anything is changed.",
      primary: "Connect a phone",
      secondary: "Read the package list first",
    },
  },
  common: {
    backToApp: "Back to WebADB",
    blog: "Blog",
    language: "Language",
    themeDark: "Switch to dark theme",
    themeLight: "Switch to light theme",
    sectionName: "WebADB Tools",
  },
};
