import type { DbMessages } from "@/lib/tools/messages/types";

export const databaseViewerEn: DbMessages = {
  features: [
    "Browse an app's databases and tables",
    "Run a read-only SQL query",
    "Edit a SharedPreferences file, with a backup",
    "Read an app's WebView data",
  ],
  metaTitle: "Read an app's database without root",
  metaDescription:
    "Open an Android app's SQLite databases in your browser, run read-only SQL against a copy, browse the tables and columns, and edit SharedPreferences with a backup taken first. No root, no install.",
  title: "App database viewer",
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
        q: "Can I read an app's database without root?",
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
};

/**
 * The name, the summary and the short navigation label.
 *
 * They live here rather than in the merge script, so that the
 * script needs no table of tools.
 */
export const index = {
  name: "App database viewer",
  summary: "Open an app's database and run SQL on it, without root.",
  short: "Database viewer",
};
