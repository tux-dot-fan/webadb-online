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
    metaTitle: "Android tools that run entirely in your browser · WebADB Tools",
    metaDescription:
      "Read an app's database, read the crash logs, check the battery, mock the GPS, switch the radios — Android tools that run entirely in your browser, over USB, with no install, no root and no upload.",
    title: "Tools that do one thing, properly",
    lead: "Every tool here answers a question you would otherwise answer with a hundred lines of adb: what is in this app's database, what just crashed, how worn the battery is, where the phone thinks it is.",
    listHeading: "What do you want to do?",
    categories: {
      mirror: {
        name: "Mirror & control",
        summary: "See the phone screen on the computer, and use it from the keyboard and mouse.",
      },
      inspect: {
        name: "Inspect & diagnose",
        summary: "Read what the phone is doing: apps, databases, crashes, network and battery.",
      },
      tune: {
        name: "Tune & simulate",
        summary: "Change how the phone behaves: identity, properties, frequencies and sensors.",
      },
      clean: {
        name: "Clean & export",
        summary: "Take apps off the phone, or take data out of it.",
      },
    },
    toolName: "Uninstall preinstalled apps",
    toolSummary:
      "See what your phone shipped with, what each app actually does, and remove the bloatware without rooting and without bricking anything.",
    tools: {
      "uninstall-preinstalled-apps": {
        name: "Remove bloatware without root",
        summary:
          "Take the apps your phone came with off it, without root.",
        short: "Remove apps",
      },
      "export-messages": {
        name: "Export WeChat chats, SMS and call logs",
        summary:
          "Get WeChat chats, SMS and call logs off the phone as a file.",
        short: "Export messages",
      },
      "identity-editor": {
        name: "Change your phone's model and Android ID",
        summary:
          "Make the phone report a different model, brand or Android ID.",
        short: "Change model",
      },
      "property-lab": {
        name: "Read and edit Android system properties",
        summary:
          "Read every system property, and change the ones that can be changed.",
        short: "System properties",
      },
      "apk-analyzer": {
        name: "APK analyzer",
        summary:
          "See what is inside an APK without sending it anywhere.",
        short: "APK analyzer",
      },
      "frequency-lab": {
        name: "Watch and lock the CPU and GPU clock",
        summary:
          "Watch the CPU, GPU and memory clock, and pin them where you want.",
        short: "Lock clock",
      },

      "database-viewer": {
  name: "Open an app's SQLite database",
  summary: "Open an app's database and run SQL on it, without root.",
  short: "Database",
},

      "crash-collector": {
  name: "Read Android crash logs",
  summary: "Read the crashes on the phone and group them by cause.",
  short: "Crash logs",
},

      "network-tools": {
  name: "Switch Wi-Fi and mobile data from your PC",
  summary: "Switch the radios on the phone from your computer.",
  short: "Network",
},

      "battery-doctor": {
  name: "Check battery health and cycle count",
  summary: "See how worn the battery is, and what drained it.",
  short: "Battery health",
},

      "sensor-simulator": {
  name: "Mock GPS location on Android",
  summary: "Make the phone think it is somewhere else.",
  short: "Mock GPS",
},

      "screen-mirror": {
  name: "Screen mirroring",
  summary: "Mirror a phone screen to the computer with sound and full-screen video.",
  short: "Screen mirror",
},

      "game-mirror": {
  name: "Game mirroring",
  summary: "Run a phone game on a virtual display and play it in the browser.",
  short: "Game mirror",
},

      "phone-control": {
  name: "Phone control",
  summary: "Control a phone from the computer with the mouse and keyboard, with sound.",
  short: "Phone control",
},
    }, 
    navHeading: "Features",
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
    features: [
      "Scan every app the phone shipped with",
      "See what each one does and how big it is",
      "Disable or remove it without root",
      "Put any change back",
    ],
    metaTitle: "Remove bloatware without root — uninstall preinstalled apps",
    metaDescription:
      "Remove the apps your Android phone shipped with. See what each one does, pick the bloatware, and uninstall it for your user profile — from your browser, over USB, with no root and nothing to install.",
    title: "Remove the apps your phone came with",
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
          q: "Can I uninstall preinstalled apps without root?",
          a: "No. Uninstalling for your user profile is a normal, unprivileged operation — the phone asks you to allow it, the same way it asks for anything else over ADB. Root is only needed to delete the system APK itself, which this tool does not do.",
        },
        {
          q: "Will removing a system app brick my phone?",
          a: "Not if it is one of the apps the tool grades as safe. The packages that can stop a phone booting — the launcher, the telephony provider, the emergency-info app — are never offered for removal at all.",
        },
        {
          q: "Can I undo an uninstall and put the app back?",
          a: "Yes. Uninstalling for your profile leaves the APK in the system partition, so the app can be restored with a single command and comes back exactly as it was. Disabling is undone the same way.",
        },
        {
          q: "Does uninstalling bloatware free up storage space?",
          a: "Partly. The system copy of the APK stays on the read-only partition — it was never taking your storage. What you get back is the app's data in /data, plus a quieter phone: no background sync, no ad network waking up every hour.",
        },
        {
          q: "Will a system update bring the deleted apps back?",
          a: "A major Android update replaces the system partition wholesale, so removed apps can reappear in a new version. That happens whether or not you removed anything. Minor updates generally leave them alone.",
        },
        {
          q: "Is it safe to uninstall my phone's own app store?",
          a: "Only if you never install anything else. Removing the store is possible and reversible, but you lose the easy way to put apps back, so the tool grades it for experts rather than safe.",
        },
        {
          q: "Does the tool upload the list of my apps anywhere?",
          a: "Only the package list, and only in your browser tab. The tool has no backend and no analytics on package names — the page cannot send your data anywhere even if it wanted to.",
        },
        {
          q: "Do I need a USB cable, or does it work over Wi-Fi?",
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
  export: {
    features: [
      "Export WeChat chats, SMS and call logs",
      "CSV, JSON or plain text",
      "Import SMS back into the phone",
      "Read the WeChat database on the phone itself",
    ],
    metaTitle: "Export WeChat chats, SMS and call logs without root",
    metaDescription:
      "Pull WeChat conversations, SMS messages and call logs off an Android phone into CSV, JSON or text. It runs in your browser over USB: nothing is uploaded, and nothing is decrypted on a server.",
    title: "Get the messages off your phone",
    lead: "Your phone holds years of conversations that exist nowhere else: WeChat chats, SMS threads, call logs. This tool reads them over USB and writes them to files you keep — on your computer, in your own format.",
    promise:
      "Everything is read and written in this browser tab. No message body, contact name or file index is uploaded to any server.",
    badges: {
      localOnly: "Stays on your computer",
      noInstall: "Nothing to install",
      reversible: "Imports back cleanly",
    },
    how: {
      heading: "How it works",
      lead: "Connect the phone, choose what to export, save the file.",
      steps: [
        {
          title: "Connect the phone",
          body: "Plug in the cable, turn on USB debugging and press Connect. The phone asks for permission once.",
        },
        {
          title: "Choose the source",
          body: "SMS and call logs need nothing special. WeChat lives in the app's private folder, so that one needs a rooted phone.",
        },
        {
          title: "Save the file",
          body: "Pick JSON for scripts and for importing back, CSV for a spreadsheet, or plain text for reading.",
        },
      ],
    },
    panel: {
      heading: "Export from your phone",
      lead: "Everything below happens in this tab. The phone is only ever read from, except when you explicitly import messages back.",
      connect: "Connect a phone",
      connectHint: "Connect over USB, then choose what to export.",
      tabs: {
        sms: "SMS",
        calls: "Call log",
        wechat: "WeChat",
      },
      sms: {
        heading: "Text messages",
        lead: "The phone's SMS inbox, sent folder and drafts, read straight from the message provider.",
        read: "Read messages",
        reading: "Reading messages…",
        count: "{count} messages",
        empty: "No messages came back from the phone.",
        importHeading: "Put messages back",
        importLead:
          "Import a JSON export from this tool. Each message keeps its original timestamp, so it lands in its old place in the thread.",
        importFile: "Choose a JSON export",
        importRun: "Import into the phone",
        importRunning: "Importing…",
        importDone: "Imported {count} messages.",
        importFailed: "The import stopped: {error}",
        importNotOurFile: "That file is not a message export from this tool.",
      },
      calls: {
        heading: "Call log",
        lead: "Every incoming, outgoing, missed and rejected call, with its duration.",
        read: "Read the call log",
        reading: "Reading the call log…",
        count: "{count} calls",
        empty: "No calls came back from the phone.",
      },
      wechat: {
        heading: "WeChat conversations",
        lead: "The chat history WeChat keeps in its own encrypted database, decrypted in this browser.",
        rootHeading: "This one needs a rooted phone",
        rootBody:
          "WeChat keeps its database in its private app folder, which only the app itself and root can read. Enable root mode and the tool will pull the database over ADB and decrypt it here.",
        rootEnable: "Enable root mode",
        rootEnabled: "Root mode is on",
        keyHeading: "The encryption key",
        keyBody:
          "Older WeChat versions encrypt the database with a key derived from the phone's IMEI and the account's UIN. The tool can derive that key itself, or you can type the seven-character key in if you already have it.",
        keyAuto: "Find the key on the phone",
        keyManual: "I know the key",
        keyLabel: "Key",
        keyPlaceholder: "7 characters, e.g. 4bc36a0",
        keyDerived: "Found a key on the phone.",
        keyFailed: "Could not work out the key from this phone.",
        read: "Read WeChat messages",
        reading: "Reading the WeChat database…",
        count: "{count} messages",
        empty: "The database opened, but it holds no messages.",
        conversations: "{count} conversations",
        noDatabase: "No WeChat database was found on this phone.",
        decryptFailed:
          "The database did not decrypt. The key is probably wrong, or this WeChat version stores its messages differently.",
        notRooted:
          "The phone refused to open WeChat's private folder. Enable root mode and try again.",
        mediaHeading: "Files",
        mediaLead:
          "WeChat also keeps every picture, voice note and video it received. The index can be exported alongside the messages.",
        mediaCount: "{count} files",
      },
      download: {
        format: "Format",
        formats: {
          json: "JSON",
          csv: "CSV",
          txt: "Text",
        },
        button: "Save the file",
        preparing: "Preparing…",
        done: "Saved.",
      },
      privacy:
        "Message bodies, contact names and file indexes stay in this tab. They are never uploaded, and the analytics events this page sends carry no message content, no contact and no device identifier.",
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "The honest version, so nothing surprises you halfway through.",
      items: [
        {
          title: "SMS and call logs need no root",
          body: "Android grants the shell user permission to read the message and call providers outright, so this works on any phone with USB debugging turned on.",
        },
        {
          title: "WeChat needs a rooted phone",
          body: "Its database lives in the app's private folder. There is no way to read it without root, and no way to fake it.",
        },
        {
          title: "The WeChat key only works on older versions",
          body: "WeChat up to 8.0.x derives its key from the phone's IMEI and the account's UIN. Newer releases changed the scheme, so you can type the key in yourself.",
        },
        {
          title: "WeChat is read-only",
          body: "The tool never writes to the WeChat database. Writing to it risks corrupting the account's message history, so it is not offered.",
        },
        {
          title: "Media files are indexed, not copied",
          body: "The file index is exported so you know what existed. Copying the media itself is a separate job, because the files live in the same private folder.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "The ones worth reading before you start.",
      items: [
        {
          q: "Are the exported WeChat messages uploaded to a server?",
          a: "No. The phone is read over USB, the database is decrypted in this tab, and the file is written by your browser. Nothing is uploaded — not the messages, not the contacts, not the file index.",
        },
        {
          q: "Why does exporting WeChat need root but SMS does not?",
          a: "Android deliberately gives the shell user read access to the message and call providers, so those work on any phone. WeChat's database is in its app's private folder, which only root can open.",
        },
        {
          q: "Can I import the exported messages back onto the phone?",
          a: "SMS, yes — import a JSON export and each message keeps its original timestamp. WeChat, no: writing into its encrypted database is not safe, so the tool only reads.",
        },
        {
          q: "Which WeChat export format should I choose?",
          a: "JSON for anything you might process or import again, CSV for a spreadsheet, and plain text for reading through.",
        },
        {
          q: "The WeChat database key does not work — what do I do?",
          a: "The automatic derivation covers older WeChat versions. Newer ones changed the scheme, so look up the key for your version and type the seven characters in.",
        },
      ],
    },
    closing: {
      heading: "Plug in a phone and see what is on it",
      body: "It takes one click, and the first export is usually more history than you expected.",
      primary: "Open the tool",
      secondary: "Back to the tools list",
    },
  },

  identity: {
    features: [
      "Change the model, brand and manufacturer",
      "Set the Android ID, serial number and Bluetooth name",
      "Change the carrier name",
      "Every change is backed up first",
    ],
    metaTitle: "Change your Android phone's model, brand and Android ID",
    metaDescription:
      "Edit an Android phone's model, brand, manufacturer, Android ID, serial number, Bluetooth name and carrier. Every change is backed up first, and a permanent warning explains what can break.",
    title: "Make your phone report a different model",
    lead: "The model name, the brand, the Android ID, the serial number: the phone carries all of them, and any of them can be rewritten. This tool reads them, lets you change them, and puts the original values back if that was a mistake.",
    promise:
      "Every change is backed up to the phone first, and every write is read back to confirm it worked. Nothing is changed without a backup, and nothing is reported as done unless it really was.",
    badges: {
      backup: "Backed up first",
      verifiable: "Every write is verified",
      reversible: "One click to restore",
    },
    warning: {
      heading: "This can break apps on your phone",
      body: "The values on this page are how the phone identifies itself, and some software uses them to decide whether to work at all. Read this before you change anything.",
      items: [
        "Google Play Services checks the device model and build fingerprint. Change them and Play Services may stop working, refuse to sign in, or refuse to install anything.",
        "Banking and payment apps check the model, the fingerprint and the Android ID. A changed model can make them refuse to start.",
        "Apps that find their licence or their saved state by serial number will treat the phone as a different device and may ask you to sign in again.",
        "Some carriers read the model to decide which bands and features to enable. A wrong model can mean no signal at all.",
        "A fingerprint that does not match the real hardware can trip safety checks that stop the phone booting, or stop updates installing.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "Read, edit, apply. The backup happens in the middle, before anything changes.",
      steps: [
        {
          title: "Read the phone",
          body: "The tool reads all eight values and the build.prop files. Nothing is written. This part needs no root.",
        },
        {
          title: "Edit what you want",
          body: "Change the fields you care about. The ones that need a root shell are marked, and the tool tells you when the phone is not giving it one.",
        },
        {
          title: "Apply, with a backup first",
          body: "The current values and the build.prop files are copied to /data/local/tmp/webadb/ before the first write. Then each change is made and read back.",
        },
      ],
    },
    editor: {
      heading: "The identity fields",
      lead: "Read the phone, edit the fields, and apply. The form is empty until the phone has been read.",
      connect: "Connect a phone",
      connectHint: "Connect over USB to read what the phone says it is.",
      read: "Read the phone",
      reading: "Reading…",
      rootOn: "Root shell",
      rootOff: "No root",
      resetpropOn: "resetprop available",
      apply: "Apply the changes",
      applying: "Applying…",
      restore: "Restore the backup",
      restoring: "Restoring…",
      restored: "The original values are back.",
      downloadBackup: "Download the backup",
      backupWritten: "Backup written to {path} on the phone.",
      rebootNeeded:
        "Some changes only take effect after a reboot. The phone will keep the old values until then.",
      unchanged: "Not changed",
      emptyValue: "Left empty, so it was not changed.",
      needsRoot:
        "This value needs a root shell. Enable root mode and read the phone again.",
      needsRootTag: "needs root",
      notApplied:
        "The phone accepted the write but did not report the new value back.",
      notInBuildProp:
        "This property is not in any build.prop on the phone, so there was nothing to edit.",
      noBackup: "There is no backup to restore.",
      fields: {
        device: {
          name: "Device",
          placeholder: "e.g. raven",
          hint: "The codename. Some apps match on it.",
        },
        brand: {
          name: "Brand",
          placeholder: "e.g. google",
          hint: "The brand shown in the launcher and in the settings.",
        },
        manufacturer: {
          name: "Manufacturer",
          placeholder: "e.g. Google",
          hint: "",
        },
        model: {
          name: "Model",
          placeholder: "e.g. Pixel 6 Pro",
          hint: "The name on the box. Also the fallback Bluetooth name.",
        },
        androidId: {
          name: "Android ID",
          placeholder: "16 hex characters",
          hint: "Unique per app and user. Apps often read it after a reboot.",
        },
        serial: {
          name: "Serial number",
          placeholder: "e.g. 1A231FDEB0031",
          hint: "The hardware serial. Changing it can make an app treat the phone as new.",
        },
        bluetoothName: {
          name: "Bluetooth name",
          placeholder: "e.g. Pixel 6 Pro",
          hint: "What other devices see when they scan for this phone.",
        },
        operator: {
          name: "Carrier",
          placeholder: "e.g. Three",
          hint: "The telephony stack may put its own value back when the SIM registers.",
        },
      },
      results: {
        ok: "Changed",
        failed: "Failed",
        skipped: "Skipped",
      },
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "The honest version, so nothing surprises you halfway through.",
      items: [
        {
          title: "The settings-backed values need no root",
          body: "The Android ID and the Bluetooth name live in the settings database, and the shell user is allowed to write there. The carrier name is a runtime property, which SELinux may refuse.",
        },
        {
          title: "The model, brand and serial need root",
          body: "ro.* properties are read-only once the phone has booted. Changing them means rewriting build.prop and rebooting, or using resetprop from Magisk to override them in memory.",
        },
        {
          title: "resetprop does not survive a reboot",
          body: "resetprop changes the value for the running system only. A phone that is rebooted goes back to what build.prop says, unless the override is made into a Magisk module.",
        },
        {
          title: "A modern phone may refuse the remount",
          body: "Editing build.prop needs the partition mounted read-write. Phones with a read-only system partition or verified boot refuse, and the tool reports that rather than pretending it worked.",
        },
        {
          title: "The carrier name is a moving target",
          body: "The telephony stack writes gsm.operator.alpha itself whenever the SIM registers. A change there is often overwritten within a minute.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "The ones worth reading before you change anything.",
      items: [
        {
          q: "Can I undo a change to the phone's model or Android ID?",
          a: "Yes. Every apply writes a backup of the values and of the build.prop files to /data/local/tmp/webadb/ on the phone, and offers the same file as a download. The Restore button puts the original values back, and the downloaded file works on any machine.",
        },
        {
          q: "Will changing the Android ID break my Google account?",
          a: "It can. Play Services checks the model and the build fingerprint against what it expects, and a mismatch has been reported to stop Play Services from working or from letting apps install. If that happens, restore the backup and reboot.",
        },
        {
          q: "Why does changing the model need root but the Android ID does not?",
          a: "The Android ID is a row in the settings database, and the shell user is allowed to write there. The model is a ro.* property, which the property service loads once at boot and then refuses to change.",
        },
        {
          q: "Which device property should I change?",
          a: "If the goal is to make an app treat the phone as a different device, the model and the fingerprint are what it looks at. If the goal is to change what the phone calls itself, the model and the Bluetooth name are enough.",
        },
        {
          q: "Is the backup really written before the change?",
          a: "Yes. The backup is written and confirmed before the first value is changed. If the backup cannot be written, the tool stops and changes nothing.",
        },
      ],
    },
    closing: {
      heading: "Read the phone first",
      body: "The read step changes nothing, and it shows you exactly what you would be overwriting.",
      primary: "Open the editor",
      secondary: "Back to the tools list",
    },
  },

  props: {
    features: [
      "Browse and search every system property",
      "Edit a property and read the value back",
      "Back up and restore build.prop",
      "Show and switch the SELinux mode",
    ],
    metaTitle: "Read and edit Android system properties with getprop",
    metaDescription:
      "Browse every getprop value on an Android phone, search them, edit the ones that can be changed, back up and restore build.prop, and check the SELinux mode — all from your browser over USB.",
    title: "See every system property, and change what you can",
    lead: "getprop knows a few hundred things about your phone: the model, the carrier, the radio, the build, the sensors, a dozen settings nobody has a name for. This tool lists them all, lets you search them, and lets you change the ones that can be changed.",
    badges: {
      danger: "Dangerous",
      readOnly: "Read-only ones are marked",
      backup: "build.prop is backed up first",
    },
    warning: {
      heading: "Changing a system property can break the phone",
      body: "Some of these properties are what the phone uses to know what it is and what it can do. Read this before you change one.",
      items: [
        "The ro.* properties cannot be changed while the phone is running. The property service loads them once, at boot, and then refuses. Trying to set one fails with “Read-only property”.",
        "The persist.* properties are written to disk, so they survive a reboot. Everything else is gone when the phone restarts.",
        "The carrier properties are written by the telephony stack, which overwrites them when the SIM registers.",
        "The SELinux switch turns off the kernel's own security checks. In permissive mode anything that gets hold of the phone can do much more than it should.",
        "A property that a vendor tool or a bootloader checks can stop the phone booting, or stop an update installing.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "Read the properties, search them, change the one you want.",
      steps: [
        {
          title: "Read everything",
          body: "One getprop call gives every property the phone has. The list is shown in a scrollable window with a search box over both the names and the values.",
        },
        {
          title: "Search for what you need",
          body: "The search matches anywhere in the name or the value, so “bluetooth” finds the properties that mention it whether they are named after it or hold it.",
        },
        {
          title: "Change it, and check",
          body: "Editing writes the value and reads it straight back. A write the phone refused is reported as a failure with the phone's own words.",
        },
      ],
    },
    properties: {
      heading: "The properties",
      lead: "Everything getprop knows. The read-only ones are marked, because the phone will not let them be changed while it is running.",
      connect: "Connect a phone",
      connectHint: "Connect over USB to read the phone's properties.",
      readAll: "Read all properties",
      reading: "Reading…",
      search: "Search the names and the values",
      count: "{shown} of {total} properties",
      keyColumn: "Name",
      valueColumn: "Value",
      kindColumn: "Kind",
      kindLabels: {
        "read-only": "read-only",
        persistent: "persistent",
        volatile: "until reboot",
      },
      kindHints: {
        "read-only": "Loaded once at boot. setprop refuses to change it.",
        persistent: "Written to disk, so it survives a reboot.",
        volatile: "Lives in memory only, and is gone after a reboot.",
      },
      readOnly: "cannot be set",
      edit: "Edit",
      save: "Save",
      cancel: "Cancel",
      written: "Changed",
      failed: "Failed",
    },
    buildProp: {
      heading: "build.prop",
      lead: "The files the boot properties came from. Backing them up is the only way back if a change goes wrong.",
      paths:
        "Checked: /system/build.prop, /system/product/build.prop, /system/vendor/build.prop, /system/odm/etc/build.prop and /system_ext/etc/build.prop. The phone's own partition layout decides which of them exist.",
      backup: "Back up build.prop",
      backingUp: "Backing up…",
      restore: "Restore the backup",
      restoring: "Restoring…",
      backupWritten: "Backup written to {path} on the phone.",
      noBackup: "There is no backup to restore.",
      readPersistent: "Show the persistent properties",
      persistentCount: "Properties written to disk:",
    },
    selinux: {
      heading: "SELinux",
      lead: "The security mode the kernel is running in.",
      danger:
        "SELinux is the kernel's own rulebook. Permissive mode keeps enforcing but only logs what it would have stopped; disabled mode stops enforcing entirely. Either way the phone is easier to attack, and some malware looks for exactly this.",
      read: "Read the mode",
      toPermissive: "Switch to permissive",
      toEnforcing: "Switch to enforcing",
      needsRoot: "Changing the mode needs a root shell. The root switch is at the top of the property panel.",
      confirmBody:
        "Turn SELinux to permissive? This is the setting that stops misbehaving apps from doing what they should not. Turn it back on when you are done.",
      confirmYes: "Yes, turn it off",
      confirmNo: "No, leave it alone",
      notApplied: "The phone did not change: it wanted {wanted}, and reports {after}.",
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "The honest version.",
      items: [
        {
          title: "Read-only properties stay read-only",
          body: "The ro.* properties are what identify the phone and its hardware. The property service refuses to change them while the phone is running, and this tool does not pretend otherwise. The model editor changes them the only way they can be changed: in build.prop, with a reboot.",
        },
        {
          title: "A property that is not persistent is gone after a reboot",
          body: "Only the persist.* properties are written to /data/property/persistent_properties. Everything else lives in memory and is forgotten when the phone restarts.",
        },
        {
          title: "The carrier properties are not yours to keep",
          body: "The telephony stack writes gsm.operator.alpha whenever the SIM registers, so a change there is usually undone within a minute.",
        },
        {
          title: "The SELinux switch needs root",
          body: "setenforce is only allowed for root. The phone also has to allow it: some vendors lock the mode down so that it cannot be changed at all, and some need the phone to be rebooted into the mode they want.",
        },
        {
          title: "Restoring build.prop needs a remountable partition",
          body: "Writing to /system means mounting it read-write, which a phone with a read-only system partition or verified boot refuses. The tool reports the refusal rather than pretending the restore worked.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "The ones worth reading first.",
      items: [
        {
          q: "Why does a system property say it is read-only?",
          a: "Because the property service loaded it once at boot and now refuses to change it. The ro.* prefix marks those. Changing one means changing the file it came from — build.prop — and rebooting, which is what the model editor does.",
        },
        {
          q: "How do I know whether a setprop change survives a reboot?",
          a: "The persist.* properties are written to /data/property/persistent_properties by the property service, and everything else is forgotten. The tool can show you that file, which is the truth rather than the promise.",
        },
        {
          q: "Is it safe to turn SELinux off on Android?",
          a: "Not really. Permissive mode is what people use when an app misbehaves and they want to see why. It leaves the phone in a state where anything that gets hold of it can do much more than it should, and it stays that way until you turn it back. Use it to diagnose, then put it back.",
        },
        {
          q: "Can editing system properties brick my phone?",
          a: "Changing a property in memory cannot — the phone reboots and forgets it. Restoring build.prop could, if the file is written badly, which is why the backup is taken before anything is touched and the file is patched rather than replaced.",
        },
        {
          q: "What is the difference between the system property viewer and the model editor?",
          a: "The model editor changes the properties that make up the phone's identity — model, brand, serial — and it does it properly, through build.prop, with a backup and a reboot. This one is the lab: it shows everything, including the hundreds of properties nobody has a name for, and edits the ones that can be edited live.",
        },
      ],
    },
    closing: {
      heading: "Read first, change second",
      body: "Reading the properties changes nothing, and it shows you exactly what is on the phone right now.",
      primary: "Open the lab",
      secondary: "Back to the tools list",
    },
  },

  apk: {
    features: [
      "Read the package, version and SDK levels",
      "List every permission and flag the dangerous ones",
      "Inspect the manifest, the resources and the native libraries",
      "Check the signing certificate — all in the browser",
    ],
    metaTitle: "Analyze an APK online — permissions, signature, manifest",
    metaDescription:
      "Drop an APK to read its package name, version, SDK levels, permissions, components, native libraries, assets, resources and signature. It is parsed in your browser; the file never leaves the machine.",
    title: "See what is inside an APK",
    lead: "An APK is a zip file with a binary manifest inside it, and most people have no way to look. This one reads it properly: the package, the version, every permission with the dangerous ones marked, the components, the native code and the signature.",
    badges: {
      safe: "Safe",
      local: "Never leaves the browser",
      offline: "Works offline",
    },
    warning: {
      heading: "This tool only reads",
      body: "It is worth saying plainly, because an APK analyser is the kind of tool people expect to upload files to.",
      items: [
        "The file is read with the browser's own File API and unpacked in memory. There is no upload, and this page makes no network requests at all.",
        "Nothing is installed, run or extracted. The APK is not a program you can execute by looking at it, and this tool does not try to.",
        "The analysis shows what the app asks for, not what it does. A permission is a request, and an app can misuse one it was granted.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "Drop a file, read the report.",
      steps: [
        {
          title: "Drop the APK",
          body: "Drag it onto the box, or click it to pick one from your computer. Nothing leaves the machine.",
        },
        {
          title: "Read the manifest",
          body: "The manifest is binary XML, not text. It is parsed here, which is what makes the package name, the SDK levels and the permission list possible.",
        },
        {
          title: "Look at the rest",
          body: "The native libraries and their architectures, the assets, the resource inventory, and the signature — who signed it and with which scheme.",
        },
      ],
    },
    drop: {
      heading: "Drop an APK here",
      lead: "Any APK from any source. Nothing is uploaded, and nothing is installed.",
      dropHere: "Drop an APK here",
      orBrowse: "or click to choose a file",
      reading: "Reading…",
      privacy:
        "The file is read in your browser and never sent anywhere. This page has no network code at all.",
    },
    identity: {
      heading: "What it is",
      package: "Package",
      version: "Version",
      sdk: "SDK",
      size: "Size",
      files: "Files",
      debuggable: "Debuggable",
      allowBackup: "Allows backup",
      yes: "Yes",
      no: "No",
    },
    permissions: {
      heading: "Permissions",
      count: "{total} in total, {dangerous} dangerous",
      permission: "Permission",
      group: "What it is for",
      kind: "Kind",
      dangerous: "Dangerous",
      normal: "Normal",
      none: "This app asks for no permissions at all.",
    },
    components: {
      heading: "What is inside",
      activities: "Activities",
      services: "Services",
      receivers: "Broadcast receivers",
      providers: "Content providers",
      none: "None.",
    },
    code: {
      heading: "The code and the content",
      architectures: "Architectures",
      libraries: "Native libraries",
      noNative: "None — this app has no native code.",
      assets: "Assets",
      noAssets: "This app ships no assets.",
      resources: "Resources",
    },
    signature: {
      heading: "The signature",
      schemes: "Schemes",
      subject: "Signed by",
      issuer: "Issued by",
      validity: "Valid",
      none: "This file carries no signature, so it will not install.",
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "The honest version.",
      items: [
        {
          title: "It reads the manifest, not the code",
          body: "The manifest says what an app declares: its package, its permissions, its components. What the code does with those permissions is another matter, and this tool does not and cannot tell you.",
        },
        {
          title: "The app name is often a reference, not a string",
          body: "The label in the manifest usually points into the resource table rather than being written out. This tool reports the reference rather than guessing at the name.",
        },
        {
          title: "Split APKs are separate files",
          body: "An app that ships as several APKs — the app itself, the language packs, the wear app — is several files, and each has to be dropped in on its own.",
        },
        {
          title: "The signature is the signer, not the app",
          body: "The certificate tells you who signed the file. A company that signs many apps signs them with the same key, so a matching fingerprint means the same publisher, not the same app.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "The ones worth reading first.",
      items: [
        {
          q: "Is my APK uploaded anywhere when I analyze it?",
          a: "No. The file is read with the browser's File API and unpacked in memory. There is no upload, and this page contains no network code — you can check by opening the developer tools and looking at the network tab while you use it.",
        },
        {
          q: "What does a dangerous permission mean in an APK?",
          a: "It means the platform asks the user before granting it, because the app can do something that matters — take a photo, read a location, send a message. It does not mean the app is malicious: plenty of honest apps need the camera.",
        },
        {
          q: "How do I check whether an APK is safe before installing it?",
          a: "This tool tells you what it asks for and who signed it. What it cannot tell you is what the code does with what it is given. A known publisher, permissions that match what the app claims to do, and a fingerprint you recognise are the parts you can check here.",
        },
        {
          q: "Why does the app name show as a reference?",
          a: "Because the manifest points at the resource table for it, and the resource table is a binary format of its own. The tool reports what the manifest actually says rather than guessing.",
        },
      ],
    },
    closing: {
      heading: "Drop a file and see",
      body: "The analysis takes a second or two, and everything stays on your machine.",
      primary: "Choose an APK",
      secondary: "Back to the tools list",
    },
  },

  freq: {
    features: [
      "Watch the live frequency of every core, the GPU, the DRAM and the NPU",
      "Find out which frequencies the driver allows",
      "Lock a part to a frequency, and unlock it again",
      "Draw the curve and export the recording",
    ],
    metaTitle: "Watch and lock the CPU, GPU and memory clock on Android",
    metaDescription:
      "See the live frequency of every core, the GPU, the memory controller and the NPU, pin them to a frequency you choose, draw the curve and export the data. Snapdragon, Exynos and Dimensity devices alike.",
    title: "Watch the clock, and pin it where you want",
    lead: "Every core, the GPU, the memory controller and the NPU report their frequency to the kernel, and the kernel lets you pin them. This tool reads all of them, draws them as curves, lets you lock any of them to a frequency the driver says it supports, and exports the whole recording.",
    badges: {
      live: "Live",
      exportable: "CSV and JSON",
      reversible: "One click to unlock",
    },
    warning: {
      heading: "Locking a frequency is not free",
      body: "Pinning a frequency makes the phone run at a speed it may not be able to sustain. Read this before you lock anything.",
      items: [
        "A frequency the hardware cannot sustain is a thermal problem. A phone locked above its rated speed will get hot, and if it cannot cool itself down it will throttle or shut down.",
        "A GPU locked at its maximum runs hotter and draws more power than one that is allowed to manage itself. That is how a battery wears out.",
        "The memory controller runs the phone. Locking the DRAM frequency can make the whole device feel slower, because the memory cannot keep up with the cores.",
        "Locking a core below its rated maximum makes it slower. That is the point, but it is still slower.",
        "The limits are restored by the unlock button, which puts back exactly what was there before. A phone that was locked by something else is not touched.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "Discover, watch, lock, export.",
      steps: [
        {
          title: "Discover",
          body: "The tool asks the phone which frequency-controlled parts it has. A modern phone reports one entry per cluster of cores rather than one per core, and the GPU, memory and NPU drivers each put their numbers somewhere different. The paths are enumerated and the files are found, not assumed.",
        },
        {
          title: "Watch",
          body: "One shell command per sample reads every node at once, so the cost is one round trip per tick rather than one per core. The curves update as the samples come in.",
        },
        {
          title: "Lock",
          body: "Pick a frequency from the list the driver reports and pin it. The two limit files are written in the order that will not be rejected, and the result is read back to confirm it took.",
        },
      ],
    },
    overview: {
      heading: "The parts",
      lead: "Read the phone to find out what frequency-controlled parts it has.",
      connect: "Connect a phone",
      connectHint: "Connect over USB to read the frequencies.",
      discover: "Read the phone",
      discovering: "Reading…",
      start: "Start watching",
      stop: "Stop watching",
      cores: "Cores",
      coresUnit: "cores",
      clusters: "Clusters",
      nodes: "Controlled parts",
      samples: "Samples",
      nothingFound: "The phone did not report any frequency-controlled parts.",
    },
    groups: {
      cpu: "CPU",
      gpu: "GPU",
      dram: "Memory",
      npu: "NPU",
      other: "Other parts",
    },
    lock: {
      heading: "Lock a frequency",
      lead: "Each row is one part. Pick a frequency from the list the driver reports and pin it.",
      nodeColumn: "Part",
      nowColumn: "Now",
      rangeColumn: "Limits",
      availableColumn: "Can be set to",
      actionColumn: "Action",
      hardware: "hardware {min} → {max}",
      pick: "Choose…",
      noList: "This driver does not list its frequencies",
      noLimits: "This part has no frequency limits to write, so it cannot be locked.",
      lock: "Lock",
      locking: "Locking…",
      unlock: "Unlock",
      unlocking: "Unlocking…",
      locked: "Locked.",
      notLocked: "The phone reports {min} → {max}, so the lock did not take.",
      unlocked: "The original limits are back.",
      needsRoot:
        "Locking needs a root shell, because the limit files belong to root. The root switch is at the top of the panel.",
    },
    export: {
      heading: "Export",
      lead: "Every sample taken so far, all the parts together.",
      csv: "Download the CSV",
      json: "Download the JSON",
      fast: "4 samples a second",
      normal: "1 sample a second",
      slow: "Every 2 seconds",
      slowest: "Every 5 seconds",
      hint:
        "The CSV has one row per sample and one column per part, with the frequencies in hertz so that a CPU and a GPU can share a file. The JSON carries the same data with the part names and units.",
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "The honest version.",
      items: [
        {
          title: "Only the parts the driver exposes",
          body: "A phone with a closed-source driver may hide its GPU frequency entirely, and some vendors remove the available_frequencies list. What the tool shows is what the kernel is willing to say; what it does not show, it cannot lock either.",
        },
        {
          title: "The lock is a limit, not an order",
          body: "Writing the minimum and the maximum to the same value tells the driver it may not run outside that range. A governor that ignores the limits — some performance governors do — will still run above the maximum, and the tool shows what the phone reports rather than what was asked for.",
        },
        {
          title: "Some parts cannot be locked at all",
          body: "The memory controller on some phones and the NPU on others have their limit files owned by the vendor daemon rather than by root, and the write fails. The tool reports the failure instead of pretending it worked.",
        },
        {
          title: "Unlocking only undoes what this tool did",
          body: "The unlock button puts back the limits that were in place when the lock was made. A phone that was already locked by something else keeps those limits.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "The ones worth reading first.",
      items: [
        {
          q: "Why does the CPU show in kHz and the GPU in Hz?",
          a: "Because that is what the drivers report. The cpufreq interface uses kilohertz and the devfreq interface uses hertz. The tool converts everything to hertz before it draws or exports, so the numbers are comparable.",
        },
        {
          q: "What is a CPU cluster on Android?",
          a: "A phone with a big.LITTLE or a three-tier design has groups of cores that share a maximum frequency. The tool groups the cores by that hardware maximum, because those are the groups worth locking together.",
        },
        {
          q: "Will locking the CPU frequency damage the phone?",
          a: "It will not damage the hardware, but it is not free either: a frequency the chip cannot sustain makes it hot, and a hot phone throttles or shuts down. Locking below the maximum is safe and simply slower.",
        },
        {
          q: "Why does my 8-core phone show only three CPUs?",
          a: "Because a modern phone reports its frequencies per cluster, not per core: the cores in a cluster share one frequency and one governor, so the kernel keeps one set of files for all of them. The tool shows the clusters and the cores each one covers. An older phone that reports per core is shown per core.",
        },
        {
          q: "Can I undo a CPU frequency lock?",
          a: "Yes. The unlock button restores the limits that were in place before the lock, and the tool keeps them for exactly that reason.",
        },
      ],
    },
    closing: {
      heading: "Watch it move",
      body: "Reading the frequencies changes nothing. It only shows you what the phone is doing.",
      primary: "Open the lab",
      secondary: "Back to the tools list",
    },
  },
  db: {
    features: [
      "Browse an app's databases and tables",
      "Run a read-only SQL query",
      "Edit a SharedPreferences file, with a backup",
      "Read an app's WebView data",
    ],
    metaTitle: "Open an app's SQLite database on Android without root",
    metaDescription:
      "Open an Android app's SQLite databases in your browser, run read-only SQL against a copy, browse the tables and columns, and edit SharedPreferences with a backup taken first. No root, no install.",
    title: "Open an app's database without root",
    lead: "Every Android app keeps its data in one directory: SQLite databases, SharedPreferences files, and the WebView profile. This tool opens them in your browser. The SQL runs against a copy, so nothing reaches the phone unless you ask it to.",
    badges: {
      caution: "Needs root or a debug build",
      local: "The SQL runs in your browser",
      backup: "Backs up before it writes",
    },
    warning: {
      heading: "This reads an app's private data, and can change it",
      body: "An app's private directory holds its account, its tokens and its messages. Reading it is harmless; writing to it is not. The preferences editor changes a file the app owns, and a running app will overwrite your change with its own copy when it exits.",
      items: [
        "Stop the app before you edit a file — force-stop it, or your edit is lost.",
        "Every write is backed up to /data/local/tmp/webadb/ first.",
        "A release build cannot be read at all without root. That is Android's sandbox.",
        "The SQL is read-only, and it runs on a copy that is thrown away when you leave.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "Three steps, and the third one is the one that decides whether anything is possible at all.",
      steps: [
        {
          title: "Pick the app",
          body: "The list is the phone's own package list. Choose the app whose data you want to look at.",
        },
        {
          title: "See how it can be reached",
          body: "With root, the directory is readable. Without root, a debug build can still be read with run-as, which runs a command as the app itself. A release build with no root is out of reach, and the tool says so.",
        },
        {
          title: "Open a file",
          body: "A database opens in the SQL panel; a preferences file opens in the editor. The database is copied into your browser first, and queried there by the same SQLite engine that reads it on the phone.",
        },
      ],
    },
    app: {
      heading: "Pick an app",
      lead: "Every installed app is listed. Search by name or by package.",
      connect: "Connect a phone",
      connectHint: "Plug the phone in with a USB cable, then connect.",
      search: "Search apps",
      searchPlaceholder: "Search by name or package",
      pick: "Open",
      noApps: "No app matches that search.",
      accessHeading: "How this app can be reached",
      accessRoot: "Root — the directory is readable and writable",
      accessDebuggable: "Debug build — run-as can read its own data",
      accessDenied: "Not reachable: a release build needs root",
      accessCheck: "Check",
    },
    files: {
      heading: "The app's files",
      databases: "Databases",
      sharedPrefs: "SharedPreferences",
      webview: "WebView data",
      other: "Other files",
      noFiles: "The directory is empty, or the app keeps nothing here.",
      open: "Open",
      back: "Back",
      unreadable:
        "These are not readable as a database. The WebView's local storage is a LevelDB store, not a SQL file.",
    },
    table: {
      heading: "The database",
      tables: "Tables",
      columns: "Columns",
      rows: "Rows",
      empty: "Pick a table, or write a query.",
      query: "Query",
      queryPlaceholder: "SELECT * FROM messages LIMIT 50",
      run: "Run",
      running: "Running…",
      queryError: "The query failed.",
      readOnly:
        "Only reading queries are allowed. The statement runs on a copy in your browser, and the copy is never written back to the phone.",
      value: "Value",
      search: "Search the rows",
      searchPlaceholder: "Search every column",
      noMatch: "No row matches that search.",
      truncated: "The browser shows the first rows only. Use a query with a LIMIT to choose which ones.",
    },
    prefs: {
      heading: "The preferences",
      key: "Key",
      value: "Value",
      edit: "Edit",
      save: "Save",
      cancel: "Cancel",
      add: "Add",
      remove: "Remove",
      backup:
        "Saving writes the file back to the phone. The previous version is copied to /data/local/tmp/webadb/ first, and the new one is read back to confirm it landed.",
      backedUp: "Backed up.",
      written: "Saved, and read back.",
      failed: "The write failed.",
      empty: "This file holds no preferences.",
      invalidKey: "A key cannot be empty.",
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "The limits are Android's, not the browser's. Here is each one and the reason behind it.",
      items: [
        {
          title: "A release build needs root",
          body: "An app's private directory is readable only by the app itself and by root. A debug build can be read with run-as, which acts as the app. Nothing in a browser can cross that line.",
        },
        {
          title: "An encrypted database stays encrypted",
          body: "Some apps encrypt their database with a key derived from the app. The file opens as an unreadable blob, and this tool does not attempt to decrypt it.",
        },
        {
          title: "The SQL never reaches the phone",
          body: "The database is copied into the browser and queried there. Writing to that copy would change nothing on the device, so no write path is offered.",
        },
        {
          title: "A running app overwrites your edit",
          body: "An app keeps its preferences in memory and writes the file when it changes. Edit it while the app runs and the app will write its own version over yours on the way out. Force-stop it first.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "The things people ask before opening an app's private data.",
      items: [
        {
          q: "Can I read an app's SQLite database without root?",
          a: "For a release build, yes. For a debug build, no: run-as runs a command as the app itself, which is enough to read its own data. The panel tells you which case you are in before you open anything.",
        },
        {
          q: "Can the SQL I run change my data?",
          a: "No. The statement runs against a copy of the database inside your browser, and the copy is thrown away when the panel closes. Only reading statements are accepted as well.",
        },
        {
          q: "Where does the SharedPreferences backup go?",
          a: "To /data/local/tmp/webadb/ on the phone, next to the tool's other files. It is a copy of the file as it was before the write, so you can put it back.",
        },
        {
          q: "Is the app's database uploaded anywhere?",
          a: "No. The database is fetched over the USB cable, queried in the browser, and never sent to a server or to an analytics service.",
        },
      ],
    },
    closing: {
      heading: "Open a database",
      body: "Pick an app, see how its data can be reached, and open the file you are after.",
      primary: "Open the tool",
      secondary: "All tools",
    },
  },
  crash: {
    features: [
      "Read the crash buffer, the dropbox and the tombstones",
      "Group the crashes by what actually caused them",
      "Show the app's own frames, not the framework's",
      "Export everything as JSON or CSV",
    ],
    metaTitle: "Read Android crash logs and tombstones without installing",
    metaDescription:
      "Collect the crashes on an Android phone from the crash buffer, the dropbox and the tombstones, group them by the cause instead of the timestamp, read the stack traces and export them.",
    title: "Read the crashes, grouped by cause",
    lead: "A phone records its own crashes. This tool collects them from the three places the system keeps them, groups them by the cause instead of by the timestamp, and shows you the frames that belong to the app rather than to the framework.",
    badges: {
      readOnly: "Nothing is written to the phone",
      local: "The export is built in the browser",
      aggregated: "Two hundred crashes are usually five bugs",
    },
    warning: {
      heading: "The crash buffer forgets",
      body: "The crash buffer is a ring buffer. It holds the last few crashes in full and drops the rest, so a phone that crashed a week ago may have nothing left to show. The dropbox keeps its entries across a reboot; the tombstones keep the native ones, and need root to read.",
      items: [
        "The crash buffer holds a handful of crashes; the dropbox holds more.",
        "The tombstones need root. Without it, the tool says so and carries on.",
        "The export contains the crash text itself — package names, stack frames and all. Read it before you send it anywhere.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "The grouping is the point, so it is worth saying how it works.",
      steps: [
        {
          title: "Read the three sources",
          body: "The crash buffer for the full text, the dropbox for the ones that survived a reboot, and the tombstones for the native crashes if root is there.",
        },
        {
          title: "Find the top of the stack",
          body: "Two crashes are the same bug when the first frame that belongs to the app is the same frame. The framework frames above it are the same in every crash and mean nothing.",
        },
        {
          title: "Rank by how often it happens",
          body: "The crash that happened forty times is the one worth fixing, so the groups are ordered by how many crashes they hold.",
        },
      ],
    },
    collect: {
      heading: "The crashes",
      lead: "Everything the phone will give up, from all three sources.",
      connect: "Connect the phone",
      connectHint: "The phone has to be connected over USB before anything can be read.",
      read: "Collect the crashes",
      reading: "Collecting…",
      sources: "Sources",
      crashBuffer: "Crash buffer",
      dropbox: "Dropbox",
      tombstones: "Tombstones",
      noCrashes: "The phone has no crash on record.",
      needsRoot: "The tombstones live in the system's own directory, so they need root.",
      source: "Source",
      time: "When",
      package: "App",
      summary: "What happened",
      occurrences: "How often",
      truncated: "The oldest crashes have already fallen out of the buffer.",
    },
    group: {
      heading: "The groups",
      lead: "One line per bug, with the count of how often it happened.",
      signature: "The cause",
      occurrences: "How often",
      lastSeen: "Last seen",
      stack: "The stack",
      appFrames: "The frames that belong to the app are the ones you can fix.",
      copy: "Copy",
      copied: "Copied",
      hideSystem: "Hide the system's own crashes",
      showSystem: "Show the system's own crashes",
      noStack: "This crash came without a stack.",
    },
    export: {
      heading: "The export",
      lead: "Everything that was collected, as a file.",
      json: "Download as JSON",
      csv: "Download as CSV",
      exported: "The file is in your downloads.",
      empty: "There is nothing to export yet.",
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "Each limit has a reason, and knowing it saves a wasted afternoon.",
      items: [
        {
          title: "The crash buffer is short",
          body: "It is a ring buffer, and the phone decides how big it is. On a busy phone it holds a handful of crashes; on a quiet one, more.",
        },
        {
          title: "The tombstones need root",
          body: "The native crash files live in /data/tombstones, which the shell user cannot read. Without root the tool lists nothing from there and says so.",
        },
        {
          title: "A crash that never reached the buffer is gone",
          body: "A process killed by the system's low-memory killer leaves no crash record at all. That is a kill, not a crash, and it is counted as an anomaly instead.",
        },
        {
          title: "The grouping is a heuristic",
          body: "Two crashes are grouped when their top app frame matches. A bug that throws from different places shows up as several groups.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "The things people ask when they are looking at a pile of crashes.",
      items: [
        {
          q: "Where do I find Android crash logs on my phone?",
          a: "Three places: the crash buffer, which holds the full text but forgets; the dropbox, which survives a reboot; and the tombstones, which are the native crash files and need root.",
        },
        {
          q: "How does the tool decide two crashes are the same?",
          a: "By the first frame of the stack that belongs to the app. The framework frames above it are identical in every crash, so they tell you nothing.",
        },
        {
          q: "Does reading the crash logs change anything on the phone?",
          a: "No. Everything is read, and the export is built in the browser from what was read.",
        },
        {
          q: "Why are the tombstones missing?",
          a: "They live in the system's own directory and need root. Without it the tool reports that it could not read them rather than pretending there are none.",
        },
      ],
    },
    closing: {
      heading: "Try it",
      body: "Collect the crashes, and see how few bugs there really are.",
      primary: "Open the tool",
      secondary: "All tools",
    },
  },
  net: {
    features: [
      "Every address, route and DNS server",
      "The Wi-Fi and the Bluetooth radio, as the phone sees them",
      "Airplane mode and mobile data, switched and read back",
      "A packet capture, taken on the phone",
    ],
    metaTitle: "Turn off Wi-Fi and mobile data from your computer",
    metaDescription:
      "Read a phone's addresses, DNS servers, Wi-Fi and Bluetooth, switch the airplane mode, the mobile data and the Wi-Fi, capture packets with tcpdump and inspect the USB link — over USB, from a browser.",
    title: "Switch the radios from your computer",
    lead: "Everything the phone knows about its own network, and the switches that change it. The catch is worth saying up front: a browser cannot open a socket, so this reads and configures the phone's interfaces — it cannot act as a network client.",
    badges: {
      caution: "The switches change the phone, not the browser",
      readOnly: "Reading changes nothing",
      reversible: "Every switch is read back after it is set",
    },
    warning: {
      heading: "Turning the radios off is not a toy",
      body: "Switching off the mobile data or putting the phone into airplane mode can break the call that is ringing, drop the tethering, and leave the phone unable to reach anything until you put it back. The tool reads the state back after every switch, so you always see what the phone actually did.",
      items: [
        "Airplane mode on Android 11 and newer is refused when the telephony stack owns it.",
        "Switching the mobile data off does not stop an upload over Wi-Fi. They are separate switches.",
        "The airplane-mode fallback writes a protected setting and often fails. When it does, the tool says so.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "Three panels, and one honest limit.",
      steps: [
        {
          title: "Read",
          body: "The addresses, the routes, the DNS servers, the Wi-Fi and the Bluetooth radio, and the USB descriptors the host sees. Every one of them comes from a standard command.",
        },
        {
          title: "Switch",
          body: "Airplane mode, the mobile data and the Wi-Fi. Each switch is written, then read back, and the result is the phone's own answer rather than the tool's assumption.",
        },
        {
          title: "Capture",
          body: "tcpdump runs on the phone and writes a capture file into the shell's own directory. The browser pulls it back over the same USB link it is already using.",
        },
      ],
    },
    info: {
      heading: "What the phone knows",
      lead: "The inventory, read with the standard commands.",
      read: "Read the network",
      reading: "Reading…",
      addresses: "Addresses",
      mac: "Hardware address",
      dns: "DNS servers",
      wifi: "The Wi-Fi radio",
      wifiSsid: "Network",
      wifiBssid: "Access point",
      wifiSignal: "Signal",
      wifiSpeed: "Link speed",
      wifiFrequency: "Frequency",
      wifiState: "State",
      noWifi: "The Wi-Fi radio is off, or the phone does not say.",
      bluetooth: "The Bluetooth radio",
      bluetoothState: "State",
      bluetoothName: "Name",
      noBluetooth: "The phone does not report a Bluetooth radio.",
      failed: "The phone refused to answer.",
    },
    toggles: {
      heading: "The switches",
      lead: "Each one is written, then read back. What you see is what the phone did.",
      airplane: "Airplane mode",
      airplaneState: "State",
      mobileData: "Mobile data",
      dataState: "State",
      wifi: "Wi-Fi",
      wifiState: "State",
      apply: "Switch it",
      applying: "Switching…",
      applied: "The phone accepted it.",
      failed: "The phone refused.",
      needsRoot: "This needs root on this phone.",
      noAirplane: "The phone does not report an airplane mode.",
    },
    capture: {
      heading: "The capture",
      lead: "tcpdump, on the phone, writing a file the browser pulls back.",
      start: "Start the capture",
      stop: "Stop",
      capturing: "Capturing…",
      seconds: "Seconds",
      saved: "The capture is on the phone.",
      failed: "The capture failed.",
      noTcpdump: "This phone has no tcpdump, so there is nothing to capture with.",
      needsRoot: "Capturing needs a permission the shell often does not have.",
      pull: "Download the capture",
      size: "Size",
      noPackets: "Nothing was captured.",
    },
    host: {
      heading: "The USB link",
      lead: "The phone as the computer sees it, and the identity it reports.",
      serial: "Serial",
      model: "Model",
      product: "Product",
      device: "Device",
      speed: "Speed",
      usb: "USB",
      features: "Features",
      unknown: "The phone did not say.",
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "The browser is the limit, and it is a real one.",
      items: [
        {
          title: "It cannot open a socket",
          body: "A browser cannot make a raw network connection, so webadb cannot act as a network client. It reads and configures the phone's own interfaces, which is a different thing entirely.",
        },
        {
          title: "Airplane mode may be refused",
          body: "From Android 11 the telephony stack can keep the radio up, and the command comes back with an error. The fallback writes a protected setting and a protected broadcast, which usually fails too.",
        },
        {
          title: "tcpdump is often not there",
          body: "Most modern Android builds do not ship it, and where it does exist the shell often lacks the permission to capture. The tool checks before it offers the button.",
        },
        {
          title: "Mobile data and Wi-Fi are separate",
          body: "Switching the mobile data off does not stop an upload over Wi-Fi, and switching the Wi-Fi off does not stop the mobile data. They are two switches and they do two things.",
        },
        {
          title: "Nothing here changes the phone's configuration",
          body: "The tool reads the addresses; it does not give the phone a new address, a new route or a new DNS server. Those need the phone's own settings screen.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "The things people ask when they want to know what the phone is really doing.",
      items: [
        {
          q: "Can this tool make my phone send a request?",
          a: "No. A browser cannot open a raw socket, so webadb cannot act as a network client. It reads and configures the phone's interfaces.",
        },
        {
          q: "Why is there no tcpdump button on my phone?",
          a: "Because the phone has no tcpdump. Most modern Android builds do not ship it, and where it does exist the shell often lacks the permission to capture. The tool checks first and says which of the two it is.",
        },
        {
          q: "Does turning mobile data off stop the Wi-Fi uploads too?",
          a: "No. They are separate switches. Turning off the mobile data stops the cellular radio; the Wi-Fi keeps working.",
        },
        {
          q: "Can I change the phone's IP address from my computer?",
          a: "No. It reads the address, the routes and the DNS servers. Giving the phone a new address is the phone's own settings screen, or root.",
        },
      ],
    },
    closing: {
      heading: "Try it",
      body: "Read what the phone knows about its network, then switch something and watch it take effect.",
      primary: "Open the tool",
      secondary: "All tools",
    },
  },
  battery: {
    features: [
      "Charge, temperature, voltage and health",
      "The cycle count and how worn the cells are",
      "What drained the battery, ranked",
      "A fake low battery, and a charge ceiling",
    ],
    metaTitle: "Check Android battery health and cycle count",
    metaDescription:
      "Read the battery's charge, temperature, voltage and health, work out how worn the cells are from the design capacity, rank what drained it, simulate a low battery and set a charge limit where the phone supports one.",
    title: "How worn is the battery, and what drained it",
    lead: "A phone's battery tells you more than the percentage in the status bar. This tool reads the battery's own numbers, works out how worn the cells are, ranks what drained it, and can make the phone say it is nearly empty.",
    badges: {
      readOnly: "Reading changes nothing",
      caution: "The fake low battery is a lie the whole phone believes",
      reversible: "Every switch has a way back",
    },
    warning: {
      heading: "The fake low battery is a lie the whole phone believes",
      body: "The platform lets you set what the battery reports. The status bar drops, the system's low-battery warnings appear, the screen dims — and the phone behaves as though it is about to die. Nothing about the hardware changes, and nothing stops the battery from charging. It has to be undone, and the tool puts the reset button next to the button that sets it.",
      items: [
        "The reset button is right beside the one that sets it. Use it before you hand the phone to somebody.",
        "The charge ceiling needs root, and only works on the phones whose maker shipped the kernel's charge-control module.",
        "The cycle count and the design capacity need root as well — the shell user cannot read the power supply class.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "Four things, in increasing order of how much the phone has to cooperate.",
      steps: [
        {
          title: "Read the numbers",
          body: "The battery service reports the charge, the temperature, the voltage, the current and the health. It costs nothing and needs nothing.",
        },
        {
          title: "Work out the wear",
          body: "The cycle count and the design capacity live in the power supply class, and the full charge divided by the design capacity is the state of health. It needs root.",
        },
        {
          title: "Rank the drain",
          body: "The battery statistics service keeps an estimate of what each app has used since the last charge. It is an estimate, and the tool says so.",
        },
        {
          title: "Push the limits",
          body: "The platform lets you set what the battery reports, and the kernel's charge-control module lets you set where charging stops. The first needs nothing, the second needs root and a phone that has it.",
        },
      ],
    },
    status: {
      heading: "The battery",
      lead: "The numbers the phone reports about its own battery.",
      read: "Read the battery",
      reading: "Reading…",
      level: "Charge",
      state: "State",
      health: "Health",
      temperature: "Temperature",
      voltage: "Voltage",
      current: "Current",
      technology: "Chemistry",
      plugType: "Charger",
      capacity: "Capacity",
      cycleCount: "Cycles",
      chargeFull: "Full charge",
      chargeFullDesign: "Design capacity",
      healthPercent: "State of health",
      uptime: "Since the last charge",
      noSysfs: "The cycle count and the design capacity live in the system's own files, so they need root.",
      failed: "The phone refused to answer.",
    },
    drain: {
      heading: "What drained it",
      lead: "The system's own estimate of what each app has used.",
      rank: "Rank the drain",
      app: "App",
      uid: "User",
      wakeups: "Wakeups",
      score: "Share",
      noData: "The phone does not report a ranking.",
      estimated: "This is an estimate.",
      note: "The estimate covers the time since the last full charge, and the phone's own idea of what an app costs is a rough one.",
    },
    simulate: {
      heading: "The fake low battery",
      lead: "Make the phone say it is nearly empty. It is the platform's own switch.",
      level: "The level to report",
      setLevel: "Set it",
      resetting: "The battery is back to normal.",
      reset: "Put it back",
      applied: "The phone is now reporting that level.",
      failed: "The phone refused.",
      warn: "Everything on the phone believes this. Put it back when you are done.",
    },
    charge: {
      heading: "The charge ceiling",
      lead: "Where the phone stops charging, if the kernel lets it be told.",
      limit: "The limit, as a percentage",
      setLimit: "Set the limit",
      clearLimit: "Clear the limit",
      node: "The node it writes to",
      unsupported: "This phone has no charge-control node, so it cannot do this.",
      needsRoot: "Writing to it needs root.",
      applied: "The limit is set.",
      failed: "The phone refused.",
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "Each limit is the platform's, not the tool's.",
      items: [
        {
          title: "The low battery is only a report",
          body: "The phone says it is nearly empty; the cells do not change. The charger still works, and the battery still charges — the reported level is simply overwritten.",
        },
        {
          title: "The wear needs root",
          body: "The cycle count and the design capacity are in the power supply class, which the shell user cannot read. Without root the tool leaves them empty rather than guessing.",
        },
        {
          title: "The drain ranking is an estimate",
          body: "The battery statistics service guesses what an app costs from how long it ran and how much it kept the radios awake. It is a good guess, and it is still a guess.",
        },
        {
          title: "The charge ceiling is not universal",
          body: "The kernel's charge-control module has to be compiled in and the phone's maker has to leave the node alone. On the phones that do not have it, the tool says so.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "The things people ask before they lie to their own phone about its battery.",
      items: [
        {
          q: "Does faking a low battery hurt the real battery?",
          a: "No. It changes what the phone reports, not the hardware. The charger still works and the battery still charges — the reported level is just overwritten until you reset it.",
        },
        {
          q: "Why are the battery cycle count and the wear empty?",
          a: "They live in the power supply class, which the shell user cannot read. They need root, and without it the tool leaves them empty.",
        },
        {
          q: "Can I stop the phone charging at 80%?",
          a: "Only if the kernel has the charge-control module and the maker left the node alone. The tool checks, writes, and reads it back — and says so plainly when the phone cannot do it.",
        },
        {
          q: "Is the battery drain ranking exact?",
          a: "No. It is the system's own estimate of what each app cost since the last full charge, based on how long it ran and how often it kept the radios awake.",
        },
      ],
    },
    closing: {
      heading: "Try it",
      body: "Read the battery, work out how worn it is, and see what has been eating it.",
      primary: "Open the tool",
      secondary: "All tools",
    },
  },
  sensor: {
    features: [
      "List every sensor the phone has",
      "Set a fake GPS position",
      "Walk a mock route through the phone",
      "Switch the sensor service into injection mode",
    ],
    metaTitle: "Mock GPS location on Android without installing an app",
    metaDescription:
      "Set a fake GPS position that every app on the phone believes: pick it on a map, search for a place, paste a map link, walk it along a route, and switch the sensor service into data-injection mode. No mock location app, no root.",
    title: "Make the phone think it is somewhere else",
    lead: "A phone's sensors are the part of it you can never see. This tool reads the whole inventory, fakes a GPS position that every app on the phone believes, and switches the sensor service into the mode a test app injects into.",
    badges: {
      caution: "The fake position reaches every app",
      reversible: "The provider is removed when you stop it",
      version: "Mock GPS needs Android 12",
    },
    warning: {
      heading: "A fake position is not a private one",
      body: "While the test provider is on, every app on the phone gets the position you set — maps, ride-hailing, weather, anything. A payment app that checks the country will see the country you typed in.",
      items: [
        "The provider is removed when you stop it, and when you leave the page.",
        "Stop it before you hand the phone to somebody else.",
        "The injection mode changes how the sensors behave for everyone, not just for one app.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "Two different mechanisms, and they are worth telling apart.",
      steps: [
        {
          title: "Read the sensors",
          body: "The sensor service lists every sensor: its name, its vendor, its range, its resolution and what it costs to keep it running. It also says which mode it is in.",
        },
        {
          title: "Set a position",
          body: "Android 12 added a test location provider that the shell can create. The tool grants the shell the mock-location permission, adds the provider, and moves it wherever you type.",
        },
        {
          title: "Walk a route",
          body: "Add waypoints and play them. The provider moves from one to the next, and the phone believes each one.",
        },
      ],
    },
    sensors: {
      heading: "The sensors",
      lead: "Every sensor the service reports, with the numbers that describe it.",
      read: "Read the sensors",
      reading: "Reading…",
      name: "Sensor",
      type: "Type",
      vendor: "Vendor",
      version: "Version",
      power: "Power",
      resolution: "Resolution",
      maxRange: "Range",
      noSensors: "No sensor was reported.",
      mode: "Mode",
      modeNormal: "Normal",
      modeInjection: "Data injection",
      modeRestricted: "Restricted",
      modeUnknown: "Unknown",
    },
    gps: {
      inputHeading: "Where should the phone think it is?",
      inputLead:
        "Most people have a place in mind, not a pair of numbers. Pick it on the map, search for it by name, paste the link from a map app, or start from where the phone already is.",
      methodMap: "Map",
      methodSearch: "Place name",
      methodLink: "A map link",
      methodHere: "Where the phone is",
      methodManual: "Coordinates",
      mapHint: "Click the map to drop a pin.",
      mapLoading: "Finding a map server that answers on this network…",
      mapNote:
        "The map is OpenStreetMap's. If one tile server is blocked on your network another one is used. None of them sees anything about your phone.",
      mapFailed:
        "The map could not be loaded: every tile server was blocked. The other ways in still work.",
      mapCredit: "© OpenStreetMap contributors",
      searchPlaceholder: "A street address, a city, a landmark",
      searchButton: "Search",
      searchNote:
        "The search goes to Photon, a geocoder that runs on OpenStreetMap's data. It gets the words and nothing else: no coordinate, no device, no identifier.",
      searchEmpty: "Nothing was found for that.",
      linkPlaceholder: "Paste a link from Google Maps, Apple Maps or OpenStreetMap",
      linkButton: "Use this link",
      linkFailed: "There are no coordinates in that link.",
      hereButton: "Use the phone's own position",
      hereFailed: "The phone does not know where it is yet.",
      nudgeLabel: "Nudge",
      manualNote:
        "Decimal degrees, or degrees, minutes and seconds — 37°25'17.4\"N works too.",
      heading: "The fake position",
      lead: "A test provider that the phone believes. Every app on it sees the position you set.",
      provider: "Provider",
      latitude: "Latitude",
      longitude: "Longitude",
      accuracy: "Accuracy",
      set: "Set the position",
      setting: "Setting…",
      applied: "The position is set.",
      failed: "The position could not be set.",
      route: "The route",
      addPoint: "Add this point",
      removePoint: "Remove the last",
      clearPoints: "Clear the route",
      play: "Play",
      stop: "Stop",
      playing: "Playing",
      step: "Step",
      points: "Points",
      noPoints: "The route is empty. Add a point to begin.",
      enable: "Enable the provider",
      disable: "Remove the provider",
      enabled: "The provider was removed.",
      needsAndroid12:
        "This phone's location service has no test providers. That command arrived in Android 12.",
      active: "The fake provider is on. Every app on the phone sees it.",
      notEnabled: "The fake provider is off.",
    },
    injection: {
      heading: "The injection mode",
      lead: "The half of sensor injection that a shell can reach.",
      package: "The package that will inject",
      placeholder: "com.example.test",
      enable: "Switch to injection mode",
      disable: "Back to normal",
      applied: "The sensor service was switched.",
      failed: "The sensor service refused.",
      explain:
        "This puts the sensor hardware into data-injection mode for one package. The values still have to come from that package's own app: the injection API is an app-side API, and no shell command reaches it. The mode is the switch; the values are the app's job.",
    },
    shake: {
      heading: "The shake",
      lead: "There is no button here, and there is a reason.",
      unavailable: "A shake cannot be simulated from here.",
      reason:
        "Injecting a value into the accelerometer or the gyroscope means calling an API that only an app on the phone can call. A browser cannot call it, and the shell has no command for it either. The emulator can, through its own console — but that console is not a USB device, so webadb cannot reach it.",
      alternative:
        "What you can do is switch the service into injection mode and let a test app on the phone produce the values. The panel above does the first half.",
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "The limits are the platform's, and each one has a reason.",
      items: [
        {
          title: "Mock locations need Android 12",
          body: "The command that creates a test provider arrived in Android 12. On an older phone there is no way to ask the location service for a fake position from a shell.",
        },
        {
          title: "The fake position reaches every app",
          body: "The test provider replaces the real one for the whole phone. That is the platform's design: a mock location is a system-wide lie, and it is how the platform's own tests work.",
        },
        {
          title: "Sensor values need an app",
          body: "The injection API belongs to the app, not to the shell. The mode can be switched from here; the numbers cannot.",
        },
        {
          title: "The emulator's sensor console is out of reach",
          body: "An emulator answers adb's sensor commands over its console port. webadb talks to a phone over USB, and to an emulator over a socket it cannot open.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "The things people ask before they let a tool lie about their position.",
      items: [
        {
          q: "Will my other apps see the fake GPS position?",
          a: "Yes. That is the point of a test provider: it replaces the real one for the whole phone. The tool removes it when you stop it and when you leave the page.",
        },
        {
          q: "Can I simulate a shake?",
          a: "Not from a browser. Injecting a value into the accelerometer is an app-side API, and the shell has no command for it. What the tool can do is put the sensor service into injection mode so a test app on the phone can.",
        },
        {
          q: "Why does mock GPS need Android 12?",
          a: "The command that creates a test location provider was added to the location service in Android 12. Before that there was no way to ask it for a fake position from a shell.",
        },
        {
          q: "Does the tool know where the phone really is?",
          a: "No. The tool never reads the real position — it only sets the fake one, and reads the position back to show you what the service now believes.",
        },
      ],
    },
    closing: {
      heading: "Try it",
      body: "Read the inventory, set a position, and watch the phone believe it.",
      primary: "Open the tool",
      secondary: "All tools",
    },
  },
  mirror: {
    features: [
      "Phone screen in a browser window",
      "Full-screen video with the phone's sound",
      "Works over USB with no app on the phone",
      "No install, no account and no root",
    ],
    metaTitle: "Mirror Android screen to PC — watch phone video and audio in the browser",
    metaDescription:
      "Mirror an Android phone screen to a computer in the browser, with sound and full-screen video. Use USB, install nothing on the phone, and need no root.",
    title: "Screen mirroring",
    lead: "Put your phone's screen in a browser window on the computer, with its sound. Use it to watch a video, follow a stream, or show a phone screen full screen — the picture and audio come over the same USB cable.",
    badges: {
      live: "Live screen and sound",
      audio: "Played in the browser",
      browser: "Runs in Chrome, Edge or Opera",
    },
    warning: {
      heading: "A live mirror, not a recording",
      body: "The phone screen and its audio play live in this tab; nothing is uploaded to a server. A long session uses the phone's battery and the USB port.",
      items: [
        "Keep the phone unlocked and the USB cable connected.",
        "Some apps block screen capture and show a black frame. That is the app, not the browser.",
        "Audio needs Android 11 or newer; older phones mirror the picture without sound.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "Three steps, and no app to install on the phone.",
      steps: [
        {
          title: "Connect over USB",
          body: "Plug the phone in, allow USB debugging, and pick it in the browser's device chooser. The page talks to the phone over WebUSB.",
        },
        {
          title: "Start the mirror",
          body: "The browser sends a small server to the phone, starts it, and opens a live video and audio stream. Nothing is installed as an app.",
        },
        {
          title: "Go full screen",
          body: "Use Full screen to fill the display, or Fill browser to make the stage use the whole tab. Then use the volume slider to set the sound in the browser.",
        },
      ],
    },
    panel: {
      connect: "Connect a phone",
      connecting: "Waiting for the phone…",
      disconnect: "Disconnect",
      start: "Start mirroring",
      starting: "Starting…",
      stop: "Stop",
      fullscreen: "Full screen",
      exitFullscreen: "Exit full screen",
      fillBrowser: "Fill browser",
      exitFill: "Exit fill",
      pip: "Picture in picture",
      exitPip: "Exit picture in picture",
      mute: "Mute sound",
      unmute: "Unmute sound",
      volume: "Browser volume",
      quality: "Video quality",
      qualityHint: "Lower quality uses less bandwidth and keeps audio and video in sync.",
      qualityNative: "Original",
      back: "Back",
      home: "Home",
      recents: "Recents",
      rotate: "Rotate",
      screenOff: "Screen off",
      screenOn: "Screen on",
      screenOffHint: "Turn the phone screen off to save battery. Mirroring and sound keep running.",
      screenOnHint: "Turn the phone screen back on.",
      keyboardPassthrough: "Keyboard passthrough",
      keyboardPassthroughHint: "Send every key except Esc directly to the phone. Browser shortcuts are suppressed. Press Esc to leave.",
      gameAdvanced: "Advanced mode",
      gameAdvancedHint: "Run the game on a virtual display so it does not take over the phone screen. Requires Android 13 or newer.",
      gameVirtualDisplay: "Virtual display",
      gameApp: "Game or app package",
      gameAppHint: "Pick an installed app or type a package name. It starts on the virtual display.",
      gameAppPlaceholder: "com.example.game",
      gameLaunch: "Launch",
      gameLaunching: "Launching…",
      gameAppsLoading: "Loading apps…",
      gameAppsEmpty: "No third-party apps found",
      gameLaunchFailed: "Could not launch the app",
      gameResolution: "Resolution",
      gameWidth: "Width",
      gameHeight: "Height",
      gameDpi: "DPI",
      gameDpiLabel: "Density (DPI)",
      gameResolutionHint: "Virtual display size in pixels and DPI. 1280×720 at 240 DPI suits most games; lower it if the stream stutters.",
      gameRealtime: "Realtime: 60 fps · 8 Mbps · hardware decode · 20 ms audio lead",
      screenSizeOriginal: "Original",
      screenSizeCustom: "Custom…",
      gamepad: "Gamepad",
      gamepadHint: "Forward a gamepad plugged into this computer (USB or Bluetooth) to the phone. In virtual display mode it lands on the virtual display.",
      gamepadNone: "No computer gamepad detected — press a button on it",
      gamepadConnected: "Gamepad",
      gameResolutionTier: "Resolution tier",
      gameAspectRatio: "Aspect ratio",
      ratioNative: "Phone ratio",
      screenSizeCurrent: "Your screen",
      screenSizeRestore: "Restore resolution",
      screenSizeRestoreHint: "Undo the last display size change and go back to the phone's own resolution.",
      screenSizeReset: "WM reset",
      screenSizeResetHint: "Clear the display size override completely and return to the panel's physical resolution.",
      ratioMonitor: "Computer display",
      computerScreen: "This display",
      done: "Done",
      close: "Close",
      keyMap: "Key mapping",
      keyMapHint: "Turn keyboard keys into touch presses at points you choose. Enter fullscreen, enable this, then drag each key to where the game's button is.",
      keyMapEdit: "Edit keys",
      keyMapEditHint: "Show the markers so you can add, drag or delete them. While editing, mapped keys are not sent to the phone.",
      keyMapAdd: "Add key",
      keyMapCapturing: "Press a key…",
      keyMapClear: "Clear",
      keyMapDelete: "Delete key",
      keyMapPreset: "Starter kits",
      keyMapPresetHint: "Load a typical layout for this game genre, then drag the keys to match your game. It replaces the current keys.",
      keyMapPresetMoba: "MOBA (Honor of Kings)",
      keyMapPresetFps: "Shooter (PUBG Mobile)",
      keyMapPresetAction: "Action RPG (Genshin-like)",
      connected: "Connected",
      notConnected: "No phone connected",
      connectFailed: "The connection failed",
      unsupported: "This browser cannot mirror the screen. Use a recent Chrome, Edge or Opera on a desktop.",
      fullscreenUnavailable: "Full screen is not available in this browser.",
      hint: "The phone must be unlocked, with USB debugging enabled. If a USB debugging prompt appears, tap Allow on the phone. Nothing is installed on the phone.",
      steps: {
        fetching: "Loading the mirroring server",
        pushing: "Sending the server to the phone",
        starting: "Starting the streaming server",
        config: "Receiving the video configuration",
        firstFrame: "Waiting for the first frame",
        playing: "Playing",
      },
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "The browser and the USB link set the limits.",
      items: [
        {
          title: "USB, not the internet",
          body: "The phone talks to the browser over the USB cable. It is a local mirror, not a remote stream, and it does not need an account or a server.",
        },
        {
          title: "Watches by default",
          body: "This page only watches the screen and plays the sound. If you need to type or use shortcuts, turn on Keyboard passthrough in the toolbar; otherwise it does not tap, type or change anything on the phone.",
        },
        {
          title: "Some apps refuse capture",
          body: "Banking, video and protected apps can block screen capture. The mirror shows a black frame until you leave that app.",
        },
        {
          title: "Audio depends on Android",
          body: "Device audio starts at Android 11. On older phones the picture still mirrors, but the browser receives no sound.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "What people ask before mirroring a phone to a computer.",
      items: [
        {
          q: "How do I mirror my Android phone to my computer without installing an app?",
          a: "Connect the phone by USB, open this page in Chrome, Edge or Opera, allow USB debugging, and press Start mirroring. The browser sends a temporary server over ADB; no app is installed on the phone.",
        },
        {
          q: "Can I watch a video on my phone on a PC with sound?",
          a: "Yes. The page plays the phone's screen and audio in the browser. Use Full screen or Fill browser, and the volume slider. Audio needs Android 11 or newer.",
        },
        {
          q: "Does screen mirroring use the internet?",
          a: "No. The video and audio travel over the USB cable between the phone and the browser. The page does not upload the screen to a server.",
        },
        {
          q: "Why is the mirrored screen black?",
          a: "Some apps block screen capture for privacy or DRM. Leave the protected app, or mirror the home screen, and the picture returns.",
        },
      ],
    },
    closing: {
      heading: "Watch the phone on the big screen",
      body: "Connect the cable and start the mirror. It runs in the browser with no app on the phone.",
      primary: "Open the mirror",
      secondary: "All tools",
    },
  },
  game: {
    features: [
      "Phone games in a browser window",
      "Virtual display and app launcher",
      "Keyboard passthrough and mouse control",
      "Works over USB with no app on the phone",
    ],
    metaTitle: "Mirror Android games to PC — virtual display, keyboard passthrough and mouse in the browser",
    metaDescription:
      "Play an Android game in a browser window on the computer. Advanced mode runs the game on a virtual display and launches an app there; keyboard passthrough sends game keys straight to the phone over USB.",
    title: "Game mirroring",
    lead: "Play a phone game in a browser window on the computer. Advanced mode opens a virtual display and launches an app there, so the phone screen stays free, and keyboard passthrough sends game keys straight through.",
    badges: {
      live: "Live screen and sound",
      audio: "Played in the browser",
      browser: "Runs in Chrome, Edge or Opera",
    },
    warning: {
      heading: "A live game screen, not a recording",
      body: "The game picture and sound play live in this tab; nothing is uploaded to a server. Virtual display mode needs Android 13 or newer, and a long session uses the phone's battery.",
      items: [
        "Keep the phone unlocked and the USB cable connected.",
        "Some apps block screen capture and show a black frame. That is the app, not the browser.",
        "Audio needs Android 11 or newer; older phones mirror the picture without sound.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "Connect, choose a game, and play.",
      steps: [
        {
          title: "Connect over USB",
          body: "Plug the phone in, allow USB debugging, and pick it in the browser's device chooser. The page talks to the phone over WebUSB.",
        },
        {
          title: "Start game mirroring",
          body: "The browser starts the scrcpy server. Turn on Advanced mode to create a virtual display for the game; otherwise the phone's own screen is mirrored. Nothing is installed as an app.",
        },
        {
          title: "Launch and play",
          body: "In Advanced mode, pick an installed app and press Launch. Use Keyboard passthrough to send all keys except Esc to the game, and click or drag on the stage for pointer control.",
        },
      ],
    },
    panel: {
      connect: "Connect a phone",
      connecting: "Waiting for the phone…",
      disconnect: "Disconnect",
      start: "Start game mirroring",
      starting: "Starting…",
      stop: "Stop",
      fullscreen: "Full screen",
      exitFullscreen: "Exit full screen",
      fillBrowser: "Fill browser",
      exitFill: "Exit fill",
      pip: "Picture in picture",
      exitPip: "Exit picture in picture",
      mute: "Mute sound",
      unmute: "Unmute sound",
      volume: "Browser volume",
      quality: "Video quality",
      qualityHint: "Lower quality uses less bandwidth and keeps audio and video in sync.",
      qualityNative: "Original",
      back: "Back",
      home: "Home",
      recents: "Recents",
      rotate: "Rotate",
      screenOff: "Screen off",
      screenOn: "Screen on",
      screenOffHint: "Turn the phone screen off to save battery. Mirroring and sound keep running.",
      screenOnHint: "Turn the phone screen back on.",
      keyboardPassthrough: "Keyboard passthrough",
      keyboardPassthroughHint: "Send every key except Esc directly to the phone. Browser shortcuts are suppressed. Press Esc to leave.",
      gameAdvanced: "Advanced mode",
      gameAdvancedHint: "Run the game on a virtual display so it does not take over the phone screen. Requires Android 13 or newer.",
      gameVirtualDisplay: "Virtual display",
      gameApp: "Game or app package",
      gameAppHint: "Pick an installed app or type a package name. It starts on the virtual display.",
      gameAppPlaceholder: "com.example.game",
      gameLaunch: "Launch",
      gameLaunching: "Launching…",
      gameAppsLoading: "Loading apps…",
      gameAppsEmpty: "No third-party apps found",
      gameLaunchFailed: "Could not launch the app",
      gameResolution: "Resolution",
      gameWidth: "Width",
      gameHeight: "Height",
      gameDpi: "DPI",
      gameDpiLabel: "Density (DPI)",
      gameResolutionHint: "Virtual display size in pixels and DPI. 1280×720 at 240 DPI suits most games; lower it if the stream stutters.",
      gameRealtime: "Realtime: 60 fps · 8 Mbps · hardware decode · 20 ms audio lead",
      screenSizeOriginal: "Original",
      screenSizeCustom: "Custom…",
      gamepad: "Gamepad",
      gamepadHint: "Forward a gamepad plugged into this computer (USB or Bluetooth) to the phone. In virtual display mode it lands on the virtual display.",
      gamepadNone: "No computer gamepad detected — press a button on it",
      gamepadConnected: "Gamepad",
      gameResolutionTier: "Resolution tier",
      gameAspectRatio: "Aspect ratio",
      ratioNative: "Phone ratio",
      screenSizeCurrent: "Your screen",
      screenSizeRestore: "Restore resolution",
      screenSizeRestoreHint: "Undo the last display size change and go back to the phone's own resolution.",
      screenSizeReset: "WM reset",
      screenSizeResetHint: "Clear the display size override completely and return to the panel's physical resolution.",
      ratioMonitor: "Computer display",
      computerScreen: "This display",
      done: "Done",
      close: "Close",
      keyMap: "Key mapping",
      keyMapHint: "Turn keyboard keys into touch presses at points you choose. Enter fullscreen, enable this, then drag each key to where the game's button is.",
      keyMapEdit: "Edit keys",
      keyMapEditHint: "Show the markers so you can add, drag or delete them. While editing, mapped keys are not sent to the phone.",
      keyMapAdd: "Add key",
      keyMapCapturing: "Press a key…",
      keyMapClear: "Clear",
      keyMapDelete: "Delete key",
      keyMapPreset: "Starter kits",
      keyMapPresetHint: "Load a typical layout for this game genre, then drag the keys to match your game. It replaces the current keys.",
      keyMapPresetMoba: "MOBA (Honor of Kings)",
      keyMapPresetFps: "Shooter (PUBG Mobile)",
      keyMapPresetAction: "Action RPG (Genshin-like)",
      connected: "Connected",
      notConnected: "No phone connected",
      connectFailed: "The connection failed",
      unsupported: "This browser cannot mirror the screen. Use a recent Chrome, Edge or Opera on a desktop.",
      fullscreenUnavailable: "Full screen is not available in this browser.",
      hint: "The phone must be unlocked, with USB debugging enabled. Turn on Advanced mode to run a game on a virtual display. If a USB debugging prompt appears, tap Allow on the phone. Nothing is installed on the phone.",
      steps: {
        fetching: "Loading the mirroring server",
        pushing: "Sending the server to the phone",
        starting: "Starting the streaming server",
        config: "Receiving the video configuration",
        firstFrame: "Waiting for the first frame",
        playing: "Playing",
      },
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "The browser and the USB link set the limits.",
      items: [
        {
          title: "USB, not the internet",
          body: "The phone talks to the browser over the USB cable. It is a local mirror, not a remote stream, and it does not need an account or a server.",
        },
        {
          title: "Control with mouse and keyboard",
          body: "Click and drag on the stage to control the game. Turn on Keyboard passthrough to send keys; Advanced mode runs the game on a virtual display and can launch an app for you.",
        },
        {
          title: "Some apps refuse capture",
          body: "Banking, video and protected apps can block screen capture. The mirror shows a black frame until you leave that app.",
        },
        {
          title: "Audio depends on Android",
          body: "Device audio starts at Android 11. On older phones the picture still mirrors, but the browser receives no sound.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "What people ask before mirroring a phone to a computer.",
      items: [
        {
          q: "How do I play an Android game on my computer without installing an app?",
          a: "Connect the phone by USB, open this page in Chrome, Edge or Opera, allow USB debugging, and press Start game mirroring. Turn on Advanced mode to create a virtual display and launch the game there; the browser sends a temporary server over ADB, so no app is installed on the phone.",
        },
        {
          q: "What does Advanced mode do?",
          a: "It creates a virtual display on the phone and lets you launch an installed game there, so the game does not take over the phone's own screen. It needs Android 13 or newer.",
        },
        {
          q: "Can I use my keyboard in the game?",
          a: "Yes. Turn on Keyboard passthrough and every key except Esc goes straight to the phone, without the browser handling shortcuts. Esc leaves passthrough. A few browser-reserved shortcuts such as Ctrl+W cannot be intercepted by a web page.",
        },
        {
          q: "Why is the mirrored screen black?",
          a: "Some apps block screen capture for privacy or DRM. Leave the protected app, or mirror the home screen, and the picture returns.",
        },
      ],
    },
    closing: {
      heading: "Play the phone game on the big screen",
      body: "Connect the cable, turn on Advanced mode, and launch your game in the browser.",
      primary: "Open game mirroring",
      secondary: "All tools",
    },
  },
  control: {
    features: [
      "Tap, type and scroll from the computer",
      "Full-screen view with the phone's sound",
      "Back, Home, Recents and rotation buttons",
      "USB only, with no app on the phone",
    ],
    metaTitle: "Control your Android phone from a computer in the browser",
    metaDescription:
      "Control an Android phone from a PC browser: mouse, keyboard, scroll, Back, Home and Recents, with the phone's screen and sound. Over USB, no app on the phone and no root.",
    title: "Phone control",
    lead: "Use the phone from the computer: click, drag, scroll and type on the mirrored screen, and hear the phone's sound. The browser sends the input over the same USB cable the picture arrives on.",
    badges: {
      live: "Live screen and sound",
      audio: "Played in the browser",
      browser: "Runs in Chrome, Edge or Opera",
    },
    warning: {
      heading: "Your mouse and keyboard control the phone",
      body: "Every click and key press is sent to the phone, so the phone can open apps, send a message or change a setting. Watch the mirrored screen before typing. The page has no undo button.",
      items: [
        "Keep the phone unlocked and the USB cable connected.",
        "The keyboard sends text to whatever field is focused on the phone. Click the field on the mirror first.",
        "Audio needs Android 11 or newer; older phones control the picture without sound.",
      ],
    },
    how: {
      heading: "How it works",
      lead: "Connect, start, then use the phone as if it were on the desk.",
      steps: [
        {
          title: "Connect over USB",
          body: "Plug the phone in, allow USB debugging, and pick it in the browser's device chooser. The page talks to the phone over WebUSB.",
        },
        {
          title: "Start the session",
          body: "The browser sends a small server to the phone and opens the video, audio and control streams. Nothing is installed as an app.",
        },
        {
          title: "Click and type",
          body: "Click the mirror to focus it. Tap, drag and scroll with the mouse; type with the keyboard; use Back, Home and Recents in the toolbar.",
        },
      ],
    },
    panel: {
      connect: "Connect a phone",
      connecting: "Waiting for the phone…",
      disconnect: "Disconnect",
      start: "Start control",
      starting: "Starting…",
      stop: "Stop",
      fullscreen: "Full screen",
      exitFullscreen: "Exit full screen",
      fillBrowser: "Fill browser",
      exitFill: "Exit fill",
      pip: "Picture in picture",
      exitPip: "Exit picture in picture",
      mute: "Mute sound",
      unmute: "Unmute sound",
      volume: "Browser volume",
      quality: "Video quality",
      qualityHint: "Lower quality uses less bandwidth and keeps audio and video in sync.",
      qualityNative: "Original",
      back: "Back",
      home: "Home",
      recents: "Recents",
      rotate: "Rotate",
      screenOff: "Screen off",
      screenOn: "Screen on",
      screenOffHint: "Turn the phone screen off to save battery. Mirroring and sound keep running.",
      screenOnHint: "Turn the phone screen back on.",
      keyboardPassthrough: "Keyboard passthrough",
      keyboardPassthroughHint: "Send every key except Esc directly to the phone. Browser shortcuts are suppressed. Press Esc to leave.",
      gameAdvanced: "Advanced mode",
      gameAdvancedHint: "Run the game on a virtual display so it does not take over the phone screen. Requires Android 13 or newer.",
      gameVirtualDisplay: "Virtual display",
      gameApp: "Game or app package",
      gameAppHint: "Pick an installed app or type a package name. It starts on the virtual display.",
      gameAppPlaceholder: "com.example.game",
      gameLaunch: "Launch",
      gameLaunching: "Launching…",
      gameAppsLoading: "Loading apps…",
      gameAppsEmpty: "No third-party apps found",
      gameLaunchFailed: "Could not launch the app",
      gameResolution: "Resolution",
      gameWidth: "Width",
      gameHeight: "Height",
      gameDpi: "DPI",
      gameDpiLabel: "Density (DPI)",
      gameResolutionHint: "Virtual display size in pixels and DPI. 1280×720 at 240 DPI suits most games; lower it if the stream stutters.",
      gameRealtime: "Realtime: 60 fps · 8 Mbps · hardware decode · 20 ms audio lead",
      screenSizeOriginal: "Original",
      screenSizeCustom: "Custom…",
      gamepad: "Gamepad",
      gamepadHint: "Forward a gamepad plugged into this computer (USB or Bluetooth) to the phone. In virtual display mode it lands on the virtual display.",
      gamepadNone: "No computer gamepad detected — press a button on it",
      gamepadConnected: "Gamepad",
      gameResolutionTier: "Resolution tier",
      gameAspectRatio: "Aspect ratio",
      ratioNative: "Phone ratio",
      screenSizeCurrent: "Your screen",
      screenSizeRestore: "Restore resolution",
      screenSizeRestoreHint: "Undo the last display size change and go back to the phone's own resolution.",
      screenSizeReset: "WM reset",
      screenSizeResetHint: "Clear the display size override completely and return to the panel's physical resolution.",
      ratioMonitor: "Computer display",
      computerScreen: "This display",
      done: "Done",
      close: "Close",
      keyMap: "Key mapping",
      keyMapHint: "Turn keyboard keys into touch presses at points you choose. Enter fullscreen, enable this, then drag each key to where the game's button is.",
      keyMapEdit: "Edit keys",
      keyMapEditHint: "Show the markers so you can add, drag or delete them. While editing, mapped keys are not sent to the phone.",
      keyMapAdd: "Add key",
      keyMapCapturing: "Press a key…",
      keyMapClear: "Clear",
      keyMapDelete: "Delete key",
      keyMapPreset: "Starter kits",
      keyMapPresetHint: "Load a typical layout for this game genre, then drag the keys to match your game. It replaces the current keys.",
      keyMapPresetMoba: "MOBA (Honor of Kings)",
      keyMapPresetFps: "Shooter (PUBG Mobile)",
      keyMapPresetAction: "Action RPG (Genshin-like)",
      connected: "Connected",
      notConnected: "No phone connected",
      connectFailed: "The connection failed",
      unsupported: "This browser cannot control the phone. Use a recent Chrome, Edge or Opera on a desktop.",
      fullscreenUnavailable: "Full screen is not available in this browser.",
      hint: "Click inside the mirror first; the keyboard then goes to the phone. If a USB debugging prompt appears, tap Allow on the phone. Nothing is installed on the phone.",
      steps: {
        fetching: "Loading the control server",
        pushing: "Sending the server to the phone",
        starting: "Starting the streaming server",
        config: "Receiving the video configuration",
        firstFrame: "Waiting for the first frame",
        playing: "Playing",
      },
    },
    limits: {
      heading: "What this can and cannot do",
      lead: "The browser and the USB link set the limits.",
      items: [
        {
          title: "USB, not the internet",
          body: "The phone talks to the browser over the USB cable. It is not a remote-control service over the internet and it needs no account or server.",
        },
        {
          title: "One phone at a time",
          body: "WebUSB connects to one device at a time. Disconnect the current phone before connecting another one.",
        },
        {
          title: "Some apps block capture",
          body: "Banking, video and protected apps can block screen capture. The mirror shows a black frame, and the blind controls should not be used.",
        },
        {
          title: "Audio depends on Android",
          body: "Device audio starts at Android 11. On older phones the screen and controls still work, but the browser receives no sound.",
        },
      ],
    },
    faq: {
      heading: "Questions",
      lead: "What people ask before controlling a phone from a computer.",
      items: [
        {
          q: "How can I control my Android phone from my computer without installing an app?",
          a: "Connect the phone by USB, open this page in Chrome, Edge or Opera, allow USB debugging, and press Start control. The browser sends a temporary server over ADB; no app is installed on the phone.",
        },
        {
          q: "Can I use a mouse and keyboard on the phone from a PC?",
          a: "Yes. Click the mirror to focus it, then click, drag, scroll and type. The phone's on-screen keyboard is not opened; the computer keyboard sends the text.",
        },
        {
          q: "Does this work over the internet?",
          a: "No. The connection is over the USB cable between the phone and the browser. There is no remote server and no account.",
        },
        {
          q: "Does phone control include sound?",
          a: "Yes on Android 11 or newer. The phone's audio plays in the browser and can be muted or set with the volume slider. Older phones show the screen without sound.",
        },
      ],
    },
    closing: {
      heading: "Keep the phone in your hand, use it on the desktop",
      body: "Connect the cable, start the session, and use the keyboard and mouse on the phone.",
      primary: "Open phone control",
      secondary: "All tools",
    },
  },
  common: {
    breadcrumbHome: "WebADB",
    breadcrumbTools: "Tools",
    backToApp: "Back to WebADB",
    blog: "Blog",
    language: "Language",
    themeDark: "Switch to dark theme",
    themeLight: "Switch to light theme",
    risk: {
      safe: "Safe",
      caution: "Careful",
      danger: "Dangerous",
    },
    root: {
      label: "Root",
      off: "root off",
      on: "root on",
      asking: "asking the phone…",
      unavailable: "this phone cannot grant root",
    },
    sectionName: "WebADB Tools",
  
    related: {
      heading: "Often next to this",
      lead: "These are the ones that come up with this one.",
    },},
};