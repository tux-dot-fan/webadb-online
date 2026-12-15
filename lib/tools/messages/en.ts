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
      "Single-purpose web tools for your Android phone. Each one runs entirely in your browser, talks to your device over USB, and needs no install and no account.",
    title: "Tools that do one thing, properly",
    lead: "WebADB is the whole ADB client. These are the small jobs that deserve their own page: one problem, one screen, and an answer you can act on without reading a forum thread first.",
    listHeading: "Available tools",
    toolName: "Uninstall preinstalled apps",
    toolSummary:
      "See what your phone shipped with, what each app actually does, and remove the bloatware without rooting and without bricking anything.",
    tools: {
      "uninstall-preinstalled-apps": {
        name: "Uninstall preinstalled apps",
        summary:
          "See what your phone shipped with, what each app actually does, and remove the bloatware without rooting and without bricking anything.",
        short: "Uninstall apps",
      },
      "export-messages": {
        name: "Export chat history, SMS and call logs",
        summary:
          "Get WeChat conversations, text messages and call records off your phone as CSV, JSON or text — read and decrypted entirely in your own browser.",
        short: "Export messages",
      },
      "identity-editor": {
        name: "Device identity editor",
        summary:
          "Read and change what your phone says it is — model, brand, Android ID, serial number, Bluetooth name and carrier — with a backup taken before anything changes.",
        short: "Identity editor",
      },
      "property-lab": {
        name: "Device property lab",
        summary:
          "Browse every system property, search them, edit the ones that can be changed, back up and restore build.prop, and look at the SELinux mode.",
        short: "Property lab",
      },
      "apk-analyzer": {
        name: "APK analyzer",
        summary:
          "Drop an APK to read its package, version, permissions, components, native code and signature — parsed in your browser, never uploaded.",
        short: "APK analyzer",
      },
      "frequency-lab": {
        name: "CPU, GPU, DRAM and NPU frequency lab",
        summary:
          "Watch the live frequency of every core, the GPU, the memory controller and the NPU, pin them to a frequency, draw the curve and export the data.",
        short: "Frequency lab",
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
  export: {
    features: [
      "Export WeChat chats, SMS and call logs",
      "CSV, JSON or plain text",
      "Import SMS back into the phone",
      "Read the WeChat database on the phone itself",
    ],
    metaTitle: "Export chat history, SMS and call logs",
    metaDescription:
      "Export WeChat conversations, SMS messages and call logs from an Android phone to CSV, JSON or text — entirely in your browser, with nothing uploaded anywhere.",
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
          q: "Do the messages go to a server?",
          a: "No. The phone is read over USB, the database is decrypted in this tab, and the file is written by your browser. Nothing is uploaded — not the messages, not the contacts, not the file index.",
        },
        {
          q: "Why does WeChat need root but SMS does not?",
          a: "Android deliberately gives the shell user read access to the message and call providers, so those work on any phone. WeChat's database is in its app's private folder, which only root can open.",
        },
        {
          q: "Can I put the messages back on the phone?",
          a: "SMS, yes — import a JSON export and each message keeps its original timestamp. WeChat, no: writing into its encrypted database is not safe, so the tool only reads.",
        },
        {
          q: "What format should I pick?",
          a: "JSON for anything you might process or import again, CSV for a spreadsheet, and plain text for reading through.",
        },
        {
          q: "The WeChat key does not work. What now?",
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
    metaTitle: "Device identity editor",
    metaDescription:
      "Change what your Android phone says it is — model, brand, manufacturer, Android ID, serial number, Bluetooth name and carrier. Every change is backed up first.",
    title: "Change what your phone says it is",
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
          q: "Can I undo this?",
          a: "Yes. Every apply writes a backup of the values and of the build.prop files to /data/local/tmp/webadb/ on the phone, and offers the same file as a download. The Restore button puts the original values back, and the downloaded file works on any machine.",
        },
        {
          q: "Will it break my Google account?",
          a: "It can. Play Services checks the model and the build fingerprint against what it expects, and a mismatch has been reported to stop Play Services from working or from letting apps install. If that happens, restore the backup and reboot.",
        },
        {
          q: "Why does the model need root but the Android ID does not?",
          a: "The Android ID is a row in the settings database, and the shell user is allowed to write there. The model is a ro.* property, which the property service loads once at boot and then refuses to change.",
        },
        {
          q: "Which value should I change?",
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
    metaTitle: "Device property lab",
    metaDescription:
      "Browse every Android system property, search them, edit the ones that can be changed, back up and restore build.prop, and look at the SELinux mode — all from the browser.",
    title: "Every property the phone has",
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
          body: "The ro.* properties are what identify the phone and its hardware. The property service refuses to change them while the phone is running, and this tool does not pretend otherwise. The identity editor changes them the only way they can be changed: in build.prop, with a reboot.",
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
          q: "Why does a property say it is read-only?",
          a: "Because the property service loaded it once at boot and now refuses to change it. The ro.* prefix marks those. Changing one means changing the file it came from — build.prop — and rebooting, which is what the identity editor does.",
        },
        {
          q: "How do I know whether a change will survive a reboot?",
          a: "The persist.* properties are written to /data/property/persistent_properties by the property service, and everything else is forgotten. The tool can show you that file, which is the truth rather than the promise.",
        },
        {
          q: "Is it safe to turn SELinux off?",
          a: "Not really. Permissive mode is what people use when an app misbehaves and they want to see why. It leaves the phone in a state where anything that gets hold of it can do much more than it should, and it stays that way until you turn it back. Use it to diagnose, then put it back.",
        },
        {
          q: "Can this tool brick my phone?",
          a: "Changing a property in memory cannot — the phone reboots and forgets it. Restoring build.prop could, if the file is written badly, which is why the backup is taken before anything is touched and the file is patched rather than replaced.",
        },
        {
          q: "What is the difference between this and the identity editor?",
          a: "The identity editor changes the properties that make up the phone's identity — model, brand, serial — and it does it properly, through build.prop, with a backup and a reboot. This one is the lab: it shows everything, including the hundreds of properties nobody has a name for, and edits the ones that can be edited live.",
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
    metaTitle: "APK analyzer",
    metaDescription:
      "Drop an APK to read its package name, version, SDK levels, permissions, components, native libraries, assets, resources and signature — parsed in your browser, never uploaded.",
    title: "Look inside an APK",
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
          q: "Does the APK get uploaded anywhere?",
          a: "No. The file is read with the browser's File API and unpacked in memory. There is no upload, and this page contains no network code — you can check by opening the developer tools and looking at the network tab while you use it.",
        },
        {
          q: "What does a dangerous permission mean?",
          a: "It means the platform asks the user before granting it, because the app can do something that matters — take a photo, read a location, send a message. It does not mean the app is malicious: plenty of honest apps need the camera.",
        },
        {
          q: "How do I know whether an APK is safe?",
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
    metaTitle: "CPU, GPU, DRAM and NPU frequency lab",
    metaDescription:
      "Watch the live frequency of every core, the GPU, the memory controller and the NPU, pin them to a frequency of your choosing, draw the curve and export the data.",
    title: "See what the phone is running at",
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
          q: "What is a cluster?",
          a: "A phone with a big.LITTLE or a three-tier design has groups of cores that share a maximum frequency. The tool groups the cores by that hardware maximum, because those are the groups worth locking together.",
        },
        {
          q: "Will locking a frequency damage the phone?",
          a: "It will not damage the hardware, but it is not free either: a frequency the chip cannot sustain makes it hot, and a hot phone throttles or shuts down. Locking below the maximum is safe and simply slower.",
        },
        {
          q: "Why is my phone showing three CPUs when it has eight cores?",
          a: "Because a modern phone reports its frequencies per cluster, not per core: the cores in a cluster share one frequency and one governor, so the kernel keeps one set of files for all of them. The tool shows the clusters and the cores each one covers. An older phone that reports per core is shown per core.",
        },
        {
          q: "Can I undo a lock?",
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
  },
};