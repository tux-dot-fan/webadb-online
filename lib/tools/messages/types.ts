/**
 * The tools section's message catalogue.
 *
 * The tools section is a **standalone mini-site**, deliberately separate
 * from the main WebADB app:
 *
 *   • It has its own URLs, its own root layout and its own stylesheet,
 *     so it never leaks into the app's Dock or landing page.
 *   • It has its own locale model: **the URL carries the language**
 *     (`/tools/`, `/tools/zh-CN/`, `/tools/ja/`), so every language is
 *     a real, indexable document with the correct `<html lang>` and its
 *     own hreflang alternates. The main app switches language on the
 *     client, which a crawler cannot see — that is fine for an app
 *     shell, but not for a page whose whole job is to be found and read.
 *
 * Because each locale is a separate document, the copy is a **typed
 * object per locale** rather than the app's gettext-style catalogue:
 * every locale file is annotated with `ToolsMessages`, so a missing or
 * renamed string is a **compile error**, not an English fallback that
 * ships unnoticed. `lib/tools/messages.test.ts` asserts the same
 * invariant at runtime.
 */

/** What the removal action does to the package. */
export type RemovalMode = "remove" | "disable";

/** The safety tiers, in the order they are presented. */
export type TierId = "recommended" | "advanced" | "expert" | "never";

export interface CatalogTableMessages {
  /** Column header for the app name. */
  app: string;
  /** Column header for the package id. */
  package: string;
  /** Column header for the safety tier. */
  tier: string;
  /** Column header for the explanation. */
  note: string;
  /** Label of the search box. */
  searchLabel: string;
  /** Placeholder inside the search box. */
  searchPlaceholder: string;
  /** Label of the tier filter. */
  tierLabel: string;
  /** The "all tiers" option in the tier filter. */
  allTiers: string;
  /** Shown when the filter matches nothing. */
  empty: string;
  /** Screen-reader text for the result count. */
  count: string;
}

export interface TierMessages {
  /** The tier's short name. */
  name: string;
  /** What the tier means. */
  description: string;
  /** What happens if you remove something in this tier. */
  consequence: string;
}

export interface OperationRow {
  /** The operation's name. */
  name: string;
  /** The exact shell command. */
  command: string;
  /** What the command actually does to the device. */
  effect: string;
  /** How to undo it. */
  reverse: string;
  /** Whether the tool offers this operation. */
  offered: boolean;
}

export interface ScannerMessages {
  /** Heading of the interactive panel. */
  heading: string;
  /** Lead paragraph of the interactive panel. */
  lead: string;
  /** Button that opens the WebUSB device picker. */
  connect: string;
  /** Button shown while the device picker is open. */
  connecting: string;
  /** Button that drops the ADB session. */
  disconnect: string;
  /** Button that scans the device for preinstalled packages. */
  scan: string;
  /** Button shown while the scan runs. */
  scanning: string;
  /** Label of the mode switch. */
  modeLabel: string;
  /** The "remove" mode. */
  modeRemove: string;
  /** The "disable" mode. */
  modeDisable: string;
  /** Explanation shown under the mode switch. */
  modeHint: string;
  /** Button that applies the chosen mode to the selection. */
  apply: string;
  /** Button that clears the selection. */
  clear: string;
  /** Button that selects every package in the safest tier. */
  selectSafe: string;
  /** Heading of the per-package list. */
  listHeading: string;
  /** Shown when the scan found nothing. */
  emptyDevice: string;
  /** Shown when a package is not in the catalogue. */
  unknownPackage: string;
  /** Heading of the "do not touch" group. */
  neverHeading: string;
  /** Lead of the "do not touch" group. */
  neverLead: string;
  /** Heading of the results list. */
  resultsHeading: string;
  /** Heading of the undo list. */
  undoHeading: string;
  /** Button that restores a removed package. */
  restore: string;
  /** Button that restores every changed package. */
  restoreAll: string;
  /** Label of the count of selected packages. */
  selected: string;
  /** Label of the count of scanned packages. */
  found: string;
  /** Text shown when a package was changed successfully. */
  ok: string;
  /** Text shown when a package could not be changed. */
  failed: string;
  /** The "not offered by this tool" badge. */
  notOffered: string;
  /** Error shown when WebUSB is unavailable. */
  unsupported: string;
  /** Error shown when the connection failed. */
  connectFailed: string;
  /** Note about what the operation touches. */
  privacyNote: string;
  /** Per-row button that removes one package. */
  removeOne: string;
  /** Per-row button that disables one package. */
  disableOne: string;
  /** Inline question before removing a package outside the safest tier. */
  confirmRemove: string;
  /** Inline question before disabling a package outside the safest tier. */
  confirmDisable: string;
  /** Cancels the inline confirmation. */
  cancel: string;
  /** Row state while its command runs. */
  working: string;
  /** Column header above the size column. */
  sizeLabel: string;
  /** Total-APK-size line; `{size}` is filled in. */
  totalSize: string;
  /** Shown per row while the sizes are still being read. */
  sizeLoading: string;
  /** Shown per row when the APK size could not be read. */
  sizeUnknown: string;
  /** Placeholder of the in-panel package search. */
  searchPlaceholder: string;
  /** Tier filter option meaning "every tier". */
  filterAll: string;
  /** Shown when the search/filter matches no package. */
  noMatch: string;
  /** Progress line; `{done}` and `{total}` are filled in. */
  progress: string;
  /** Button that removes every package in the safest tier. */
  bulkRemove: string;
  /** Summary after changes; `{count}` and `{size}` are filled in. */
  changedSummary: string;
  /** The honest note about what a user-scope uninstall actually frees. */
  honestNote: string;
  /** Shown while the WebUSB chooser is open. */
  choosing: string;
  /** Shown after the chooser has been open for a while without a pick. */
  choosingSlow: string;
  /** Heading of the "the phone does not appear" checklist. */
  checklistTitle: string;
  /** The checklist itself, one line per thing to check. */
  checklist: string[];
  /** Button that reopens the chooser. */
  retry: string;
  /** Shown while reconnecting to a phone this site already knows. */
  reconnecting: string;
}

export interface UninstallMessages {
  /** The capabilities, as a list of short phrases. */
  features: string[];
  /** Browser tab title. */
  metaTitle: string;
  /** Meta description for search engines. */
  metaDescription: string;
  /** Headline. */
  title: string;
  /** Lead paragraph under the headline. */
  lead: string;
  /** The short promise under the headline. */
  promise: string;
  /** Trust badges. */
  badges: {
    noRoot: string;
    reversible: string;
    noInstall: string;
    onDevice: string;
  };
  /** "How it works" section. */
  how: {
    heading: string;
    lead: string;
    steps: { title: string; body: string }[];
  };
  /** The interactive scanner. */
  scanner: ScannerMessages;
  /** The "what removal really does" section. */
  operations: {
    heading: string;
    lead: string;
    columns: {
      operation: string;
      command: string;
      effect: string;
      reverse: string;
    };
    offered: string;
    notOffered: string;
    rows: OperationRow[];
    footnote: string;
  };
  /** The safety tier explainer. */
  tiers: {
    heading: string;
    lead: string;
    items: TierMessages[];
  };
  /** The catalogue of known packages. */
  catalog: {
    heading: string;
    lead: string;
    table: CatalogTableMessages;
  };
  /** The "never remove these" section. */
  never: {
    heading: string;
    lead: string;
  };
  /** The FAQ. */
  faq: {
    heading: string;
    lead: string;
    items: { q: string; a: string }[];
  };
  /** The closing call to action. */
  closing: {
    heading: string;
    body: string;
    primary: string;
    secondary: string;
  };
}

export interface IndexMessages {
  /** Browser tab title. */
  metaTitle: string;
  /** Meta description for search engines. */
  metaDescription: string;
  /** Headline. */
  title: string;
  /** Lead paragraph. */
  lead: string;
  /** Heading above the tool list. */
  listHeading: string;
  /** The four groups of tools on the index page. */
  categories: Record<
    "mirror" | "inspect" | "tune" | "clean",
    { name: string; summary: string }
  >;
  /** The tool's name. Used where one tool is referred to on its own. */
  toolName: string;
  /** The tool's one-line summary. */
  toolSummary: string;
  /**
   * One name and summary per tool, keyed by the registry id.
   *
   * The index lists every tool, so each entry needs its own words — a
   * single shared sentence would describe whichever tool the reader
   * happens to be looking at.
   */
  tools: Record<
    string,
    {
      /** The full name, for the index cards. */
      name: string;
      /** The one-line summary, for the index cards. */
      summary: string;
      /** The short name, for the navigation column. */
      short: string;
    }
  >;
  /** Link label to the tool. */
  openTool: string;
  /** Heading of the navigation column. */
  navHeading: string;
  /** Heading of the "more tools" block. */
  moreHeading: string;
  /** Body of the "more tools" block. */
  moreBody: string;
  /** The promises the section keeps. */
  promises: { title: string; body: string }[];
}


/** The message-export tool. */
export interface ExportMessages {
  /** The capabilities, as a list of short phrases. */
  features: string[];
  /** Browser tab title. */
  metaTitle: string;
  /** Meta description for search engines. */
  metaDescription: string;
  /** Headline. */
  title: string;
  /** Lead paragraph. */
  lead: string;
  /** The short promise under the headline. */
  promise: string;
  /** Trust badges. */
  badges: {
    localOnly: string;
    noInstall: string;
    reversible: string;
  };
  /** "How it works" section. */
  how: {
    heading: string;
    lead: string;
    steps: { title: string; body: string }[];
  };
  /** The interactive panel. */
  panel: {
    heading: string;
    lead: string;
    connect: string;
    connectHint: string;
    /** The tabs: SMS, calls, WeChat. */
    tabs: { sms: string; calls: string; wechat: string };
    /** The SMS tab. */
    sms: {
      heading: string;
      lead: string;
      read: string;
      reading: string;
      count: string;
      empty: string;
      importHeading: string;
      importLead: string;
      importFile: string;
      importRun: string;
      importRunning: string;
      importDone: string;
      importFailed: string;
      importNotOurFile: string;
    };
    /** The call-log tab. */
    calls: {
      heading: string;
      lead: string;
      read: string;
      reading: string;
      count: string;
      empty: string;
    };
    /** The WeChat tab. */
    wechat: {
      heading: string;
      lead: string;
      /** Why root is needed. */
      rootHeading: string;
      rootBody: string;
      rootEnable: string;
      rootEnabled: string;
      /** The key. */
      keyHeading: string;
      keyBody: string;
      keyAuto: string;
      keyManual: string;
      keyLabel: string;
      keyPlaceholder: string;
      keyDerived: string;
      keyFailed: string;
      /** Reading the database. */
      read: string;
      reading: string;
      /** The result. */
      count: string;
      empty: string;
      conversations: string;
      noDatabase: string;
      decryptFailed: string;
      notRooted: string;
      /** Media. */
      mediaHeading: string;
      mediaLead: string;
      mediaCount: string;
    };
    /** The download row. */
    download: {
      format: string;
      formats: { json: string; csv: string; txt: string };
      button: string;
      preparing: string;
      done: string;
    };
    /** The privacy note. */
    privacy: string;
  };
  /** The "what you can and cannot do" section. */
  limits: {
    heading: string;
    lead: string;
    items: { title: string; body: string }[];
  };
  /** The FAQ. */
  faq: {
    heading: string;
    lead: string;
    items: { q: string; a: string }[];
  };
  /** The closing call to action. */
  closing: {
    heading: string;
    body: string;
    primary: string;
    secondary: string;
  };
}

/** The identity editor. */
export interface IdentityMessages {
  /** The capabilities, as a list of short phrases. */
  features: string[];
  /** Browser tab title. */
  metaTitle: string;
  /** Meta description for search engines. */
  metaDescription: string;
  /** Headline. */
  title: string;
  /** Lead paragraph. */
  lead: string;
  /** The short promise under the headline. */
  promise: string;
  /** Trust badges. */
  badges: { backup: string; verifiable: string; reversible: string };
  /** The warning at the top of the page. */
  warning: {
    heading: string;
    body: string;
    items: string[];
  };
  /** "How it works" section. */
  how: { heading: string; lead: string; steps: { title: string; body: string }[] };
  /** The interactive editor. */
  editor: {
    heading: string;
    lead: string;
    connect: string;
    connectHint: string;
    read: string;
    reading: string;
    rootOn: string;
    rootOff: string;
    resetpropOn: string;
    apply: string;
    applying: string;
    restore: string;
    restoring: string;
    restored: string;
    downloadBackup: string;
    backupWritten: string;
    rebootNeeded: string;
    unchanged: string;
    emptyValue: string;
    needsRoot: string;
    needsRootTag: string;
    notApplied: string;
    notInBuildProp: string;
    noBackup: string;
    /** One entry per field, keyed by the field id. */
    fields: Record<
      string,
      { name: string; placeholder: string; hint: string }
    >;
    /** The per-field outcome. */
    results: { ok: string; failed: string; skipped: string };
  };
  /** The "what it can and cannot do" section. */
  limits: { heading: string; lead: string; items: { title: string; body: string }[] };
  /** The FAQ. */
  faq: { heading: string; lead: string; items: { q: string; a: string }[] };
  /** The closing call to action. */
  closing: { heading: string; body: string; primary: string; secondary: string };
}

/** The device property lab. */
export interface PropsMessages {
  /** The capabilities, as a list of short phrases. */
  features: string[];
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  badges: { danger: string; readOnly: string; backup: string };
  warning: { heading: string; body: string; items: string[] };
  how: { heading: string; lead: string; steps: { title: string; body: string }[] };
  /** The property browser. */
  properties: {
    heading: string;
    lead: string;
    connect: string;
    connectHint: string;
    readAll: string;
    reading: string;
    search: string;
    count: string;
    keyColumn: string;
    valueColumn: string;
    kindColumn: string;
    kindLabels: Record<"read-only" | "persistent" | "volatile", string>;
    kindHints: Record<"read-only" | "persistent" | "volatile", string>;
    readOnly: string;
    edit: string;
    save: string;
    cancel: string;
    written: string;
    failed: string;
  };
  /** The build.prop backup. */
  buildProp: {
    heading: string;
    lead: string;
    paths: string;
    backup: string;
    backingUp: string;
    restore: string;
    restoring: string;
    backupWritten: string;
    noBackup: string;
    readPersistent: string;
    persistentCount: string;
  };
  /** The SELinux panel. */
  selinux: {
    heading: string;
    lead: string;
    danger: string;
    read: string;
    toPermissive: string;
    toEnforcing: string;
    needsRoot: string;
    confirmBody: string;
    confirmYes: string;
    confirmNo: string;
    notApplied: string;
  };
  limits: { heading: string; lead: string; items: { title: string; body: string }[] };
  faq: { heading: string; lead: string; items: { q: string; a: string }[] };
  closing: { heading: string; body: string; primary: string; secondary: string };
}

/** The APK analyzer. */
export interface ApkMessages {
  /** The capabilities, as a list of short phrases. */
  features: string[];
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  badges: { safe: string; local: string; offline: string };
  warning: { heading: string; body: string; items: string[] };
  how: { heading: string; lead: string; steps: { title: string; body: string }[] };
  /** The drop zone. */
  drop: {
    heading: string;
    lead: string;
    dropHere: string;
    orBrowse: string;
    reading: string;
    privacy: string;
  };
  /** What the app is. */
  identity: {
    heading: string;
    package: string;
    version: string;
    sdk: string;
    size: string;
    files: string;
    debuggable: string;
    allowBackup: string;
    yes: string;
    no: string;
  };
  /** The permissions. */
  permissions: {
    heading: string;
    count: string;
    permission: string;
    group: string;
    kind: string;
    dangerous: string;
    normal: string;
    none: string;
  };
  /** The components. */
  components: {
    heading: string;
    activities: string;
    services: string;
    receivers: string;
    providers: string;
    none: string;
  };
  /** The code and the assets. */
  code: {
    heading: string;
    architectures: string;
    libraries: string;
    noNative: string;
    assets: string;
    noAssets: string;
    resources: string;
  };
  /** The signature. */
  signature: {
    heading: string;
    schemes: string;
    subject: string;
    issuer: string;
    validity: string;
    none: string;
  };
  limits: { heading: string; lead: string; items: { title: string; body: string }[] };
  faq: { heading: string; lead: string; items: { q: string; a: string }[] };
  closing: { heading: string; body: string; primary: string; secondary: string };
}

/** The frequency lab. */
export interface FreqMessages {
  /** The capabilities, as a list of short phrases. */
  features: string[];
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  badges: { live: string; exportable: string; reversible: string };
  warning: { heading: string; body: string; items: string[] };
  how: { heading: string; lead: string; steps: { title: string; body: string }[] };
  /** The overview panel. */
  overview: {
    heading: string;
    lead: string;
    connect: string;
    connectHint: string;
    discover: string;
    discovering: string;
    start: string;
    stop: string;
    cores: string;
    coresUnit: string;
    clusters: string;
    nodes: string;
    samples: string;
    nothingFound: string;
  };
  /** The group headings. */
  groups: Record<"cpu" | "gpu" | "dram" | "npu" | "other", string>;
  /** The locking table. */
  lock: {
    heading: string;
    lead: string;
    nodeColumn: string;
    nowColumn: string;
    rangeColumn: string;
    availableColumn: string;
    actionColumn: string;
    hardware: string;
    pick: string;
    noList: string;
    noLimits: string;
    lock: string;
    locking: string;
    unlock: string;
    unlocking: string;
    locked: string;
    notLocked: string;
    unlocked: string;
    needsRoot: string;
  };
  /** The export panel. */
  export: {
    heading: string;
    lead: string;
    csv: string;
    json: string;
    fast: string;
    normal: string;
    slow: string;
    slowest: string;
    hint: string;
  };
  limits: { heading: string; lead: string; items: { title: string; body: string }[] };
  faq: { heading: string; lead: string; items: { q: string; a: string }[] };
  closing: { heading: string; body: string; primary: string; secondary: string };
}

export interface CommonMessages {
  /** Link back to the main app. */
  backToApp: string;
  /** The breadcrumb's first crumb: the site. */
  breadcrumbHome: string;
  /** The breadcrumb's second crumb: the tools section. */
  breadcrumbTools: string;
  /** Link to the blog. */
  blog: string;
  /** Label of the language switcher. */
  language: string;
  /** Tooltip of the theme toggle (switch to dark). */
  themeDark: string;
  /** Tooltip of the theme toggle (switch to light). */
  themeLight: string;
  /** The section's own name, used in the header. */
  sectionName: string;
  /** How dangerous each tool is. */
  risk: { safe: string; caution: string; danger: string };
  /** The section that links the tools that go together. */
  related: { heading: string; lead: string };
  /** The root-mode switch. */
  root: {
    /** The name of the switch. */
    label: string;
    /** The state when root is off. */
    off: string;
    /** The state when root is on. */
    on: string;
    /** The state while the phone is being asked. */
    asking: string;
    /** Shown when the phone cannot grant root at all. */
    unavailable: string;
  };
}

/**
 * The message blocks of the five tools added in the second wave.
 *
 * They follow the shape the first wave established: a flat set of
 * page-level strings (title, lead, badges, features, warning, how,
 * limits, faq, closing) plus one nested block per interactive panel.
 *
 * The rule the whole catalogue follows: **a missing key is a compile
 * error**, so these types are the contract between the page and the
 * three locale files. Add a field here and every locale has to answer
 * for it before the build is green.
 */

export interface DbMessages {
  /** The capabilities, as a list of short phrases. */
  features: string[];
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  badges: { caution: string; local: string; backup: string };
  warning: { heading: string; body: string; items: string[] };
  how: { heading: string; lead: string; steps: { title: string; body: string }[] };
  /** Picking the app whose data to open. */
  app: {
    heading: string;
    lead: string;
    connect: string;
    connectHint: string;
    search: string;
    searchPlaceholder: string;
    pick: string;
    noApps: string;
    accessHeading: string;
    accessRoot: string;
    accessDebuggable: string;
    accessDenied: string;
    accessCheck: string;
  };
  /** The file browser inside the app's data directory. */
  files: {
    heading: string;
    databases: string;
    sharedPrefs: string;
    webview: string;
    other: string;
    noFiles: string;
    open: string;
    back: string;
    unreadable: string;
  };
  /** The SQL browser. */
  table: {
    heading: string;
    tables: string;
    columns: string;
    rows: string;
    empty: string;
    query: string;
    queryPlaceholder: string;
    run: string;
    running: string;
    queryError: string;
    readOnly: string;
    value: string;
    search: string;
    searchPlaceholder: string;
    noMatch: string;
    truncated: string;
  };
  /** The SharedPreferences editor. */
  prefs: {
    heading: string;
    key: string;
    value: string;
    edit: string;
    save: string;
    cancel: string;
    add: string;
    remove: string;
    backup: string;
    backedUp: string;
    written: string;
    failed: string;
    empty: string;
    invalidKey: string;
  };
  limits: { heading: string; lead: string; items: { title: string; body: string }[] };
  faq: { heading: string; lead: string; items: { q: string; a: string }[] };
  closing: { heading: string; body: string; primary: string; secondary: string };
}

export interface CrashMessages {
  features: string[];
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  badges: { readOnly: string; local: string; aggregated: string };
  warning: { heading: string; body: string; items: string[] };
  how: { heading: string; lead: string; steps: { title: string; body: string }[] };
  /** Where the crashes come from. */
  collect: {
    heading: string;
    lead: string;
    connect: string;
    connectHint: string;
    read: string;
    reading: string;
    sources: string;
    crashBuffer: string;
    dropbox: string;
    tombstones: string;
    noCrashes: string;
    needsRoot: string;
    source: string;
    time: string;
    package: string;
    summary: string;
    occurrences: string;
    truncated: string;
  };
  /** The grouped view. */
  group: {
    heading: string;
    lead: string;
    signature: string;
    occurrences: string;
    lastSeen: string;
    stack: string;
    appFrames: string;
    copy: string;
    copied: string;
    hideSystem: string;
    showSystem: string;
    noStack: string;
  };
  /** The export. */
  export: {
    heading: string;
    lead: string;
    json: string;
    csv: string;
    exported: string;
    empty: string;
  };
  limits: { heading: string; lead: string; items: { title: string; body: string }[] };
  faq: { heading: string; lead: string; items: { q: string; a: string }[] };
  closing: { heading: string; body: string; primary: string; secondary: string };
}

export interface NetMessages {
  features: string[];
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  badges: { caution: string; readOnly: string; reversible: string };
  warning: { heading: string; body: string; items: string[] };
  how: { heading: string; lead: string; steps: { title: string; body: string }[] };
  /** The read-only inventory. */
  info: {
    heading: string;
    lead: string;
    read: string;
    reading: string;
    addresses: string;
    mac: string;
    dns: string;
    wifi: string;
    wifiSsid: string;
    wifiBssid: string;
    wifiSignal: string;
    wifiSpeed: string;
    wifiFrequency: string;
    wifiState: string;
    noWifi: string;
    bluetooth: string;
    bluetoothState: string;
    bluetoothName: string;
    noBluetooth: string;
    failed: string;
  };
  /** The switches. */
  toggles: {
    heading: string;
    lead: string;
    airplane: string;
    airplaneState: string;
    mobileData: string;
    dataState: string;
    wifi: string;
    wifiState: string;
    apply: string;
    applying: string;
    applied: string;
    failed: string;
    needsRoot: string;
    noAirplane: string;
  };
  /** The packet capture. */
  capture: {
    heading: string;
    lead: string;
    start: string;
    stop: string;
    capturing: string;
    seconds: string;
    saved: string;
    failed: string;
    noTcpdump: string;
    needsRoot: string;
    pull: string;
    size: string;
    noPackets: string;
  };
  /** The host-side connection. */
  host: {
    heading: string;
    lead: string;
    serial: string;
    model: string;
    product: string;
    device: string;
    speed: string;
    usb: string;
    features: string;
    unknown: string;
  };
  limits: { heading: string; lead: string; items: { title: string; body: string }[] };
  faq: { heading: string; lead: string; items: { q: string; a: string }[] };
  closing: { heading: string; body: string; primary: string; secondary: string };
}

export interface BatteryMessages {
  features: string[];
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  badges: { readOnly: string; caution: string; reversible: string };
  warning: { heading: string; body: string; items: string[] };
  how: { heading: string; lead: string; steps: { title: string; body: string }[] };
  /** The battery's own numbers. */
  status: {
    heading: string;
    lead: string;
    read: string;
    reading: string;
    level: string;
    state: string;
    health: string;
    temperature: string;
    voltage: string;
    current: string;
    technology: string;
    plugType: string;
    capacity: string;
    cycleCount: string;
    chargeFull: string;
    chargeFullDesign: string;
    healthPercent: string;
    uptime: string;
    noSysfs: string;
    failed: string;
  };
  /** Who drained the battery. */
  drain: {
    heading: string;
    lead: string;
    rank: string;
    app: string;
    uid: string;
    wakeups: string;
    score: string;
    noData: string;
    estimated: string;
    note: string;
  };
  /** The fake low battery. */
  simulate: {
    heading: string;
    lead: string;
    level: string;
    setLevel: string;
    resetting: string;
    reset: string;
    applied: string;
    failed: string;
    warn: string;
  };
  /** The charge ceiling. */
  charge: {
    heading: string;
    lead: string;
    limit: string;
    setLimit: string;
    clearLimit: string;
    node: string;
    unsupported: string;
    needsRoot: string;
    applied: string;
    failed: string;
  };
  limits: { heading: string; lead: string; items: { title: string; body: string }[] };
  faq: { heading: string; lead: string; items: { q: string; a: string }[] };
  closing: { heading: string; body: string; primary: string; secondary: string };
}

export interface SensorMessages {
  features: string[];
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  badges: { caution: string; reversible: string; version: string };
  warning: { heading: string; body: string; items: string[] };
  how: { heading: string; lead: string; steps: { title: string; body: string }[] };
  /** The sensor inventory. */
  sensors: {
    heading: string;
    lead: string;
    read: string;
    reading: string;
    name: string;
    type: string;
    vendor: string;
    version: string;
    power: string;
    resolution: string;
    maxRange: string;
    noSensors: string;
    mode: string;
    modeNormal: string;
    modeInjection: string;
    modeRestricted: string;
    modeUnknown: string;
  };
  /** The mock GPS provider. */
  gps: {
    heading: string;
    lead: string;
    /** The ways of getting a position in. */
    inputHeading: string;
    inputLead: string;
    methodMap: string;
    methodSearch: string;
    methodLink: string;
    methodHere: string;
    methodManual: string;
    mapHint: string;
    mapLoading: string;
    mapNote: string;
    mapFailed: string;
    mapCredit: string;
    searchPlaceholder: string;
    searchButton: string;
    searchNote: string;
    searchEmpty: string;
    linkPlaceholder: string;
    linkButton: string;
    linkFailed: string;
    hereButton: string;
    hereFailed: string;
    nudgeLabel: string;
    manualNote: string;
    provider: string;
    latitude: string;
    longitude: string;
    accuracy: string;
    set: string;
    setting: string;
    applied: string;
    failed: string;
    route: string;
    addPoint: string;
    removePoint: string;
    clearPoints: string;
    play: string;
    stop: string;
    playing: string;
    step: string;
    points: string;
    noPoints: string;
    enable: string;
    disable: string;
    enabled: string;
    needsAndroid12: string;
    active: string;
    notEnabled: string;
  };
  /** The data-injection mode. */
  injection: {
    heading: string;
    lead: string;
    package: string;
    placeholder: string;
    enable: string;
    disable: string;
    applied: string;
    failed: string;
    explain: string;
  };
  /** What the shell cannot do. */
  shake: {
    heading: string;
    lead: string;
    unavailable: string;
    reason: string;
    alternative: string;
  };
  limits: { heading: string; lead: string; items: { title: string; body: string }[] };
  faq: { heading: string; lead: string; items: { q: string; a: string }[] };
  closing: { heading: string; body: string; primary: string; secondary: string };
}

export interface ScrcpyPanelMessages {
  connect: string;
  connecting: string;
  disconnect: string;
  start: string;
  starting: string;
  stop: string;
  fullscreen: string;
  exitFullscreen: string;
  fillBrowser: string;
  exitFill: string;
  pip: string;
  exitPip: string;
  mute: string;
  unmute: string;
  volume: string;
  quality: string;
  qualityHint: string;
  qualityNative: string;
  back: string;
  home: string;
  recents: string;
  rotate: string;
  screenOff: string;
  screenOn: string;
  screenOffHint: string;
  screenOnHint: string;
  keyboardPassthrough: string;
  keyboardPassthroughHint: string;
  gameAdvanced: string;
  gameAdvancedHint: string;
  gameVirtualDisplay: string;
  gameApp: string;
  gameAppHint: string;
  gameAppPlaceholder: string;
  gameLaunch: string;
  gameLaunching: string;
  gameAppsLoading: string;
  gameAppsEmpty: string;
  gameLaunchFailed: string;
  gameResolution: string;
  gameWidth: string;
  gameHeight: string;
  gameDpi: string;
  gameDpiLabel: string;
  gameResolutionHint: string;
  gameRealtime: string;
  screenSizeOriginal: string;
  screenSizeCustom: string;
  gamepad: string;
  gamepadHint: string;
  gamepadNone: string;
  gamepadConnected: string;
  gameResolutionTier: string;
  gameAspectRatio: string;
  ratioNative: string;
  screenSizeCurrent: string;
  screenSizeRestore: string;
  screenSizeRestoreHint: string;
  screenSizeReset: string;
  screenSizeResetHint: string;
  ratioMonitor: string;
  computerScreen: string;
  done: string;
  close: string;
  keyMap: string;
  keyMapHint: string;
  keyMapEdit: string;
  keyMapEditHint: string;
  keyMapAdd: string;
  keyMapCapturing: string;
  keyMapClear: string;
  keyMapDelete: string;
  keyMapPreset: string;
  keyMapPresetHint: string;
  keyMapPresetMoba: string;
  keyMapPresetFps: string;
  keyMapPresetAction: string;
  keyMapPresetFps3: string;
  keyMapPresetFps4: string;
  keyMapPresetTft: string;
  keyMapPresetHonkai: string;
  keyMapKits: string;
  keyMapSaveKit: string;
  keyMapKitName: string;
  keyMapSave: string;
  keyMapCancel: string;
  keyMapKitDelete: string;
  mouseLook: string;
  mouseLookHint: string;
  mouseLookLocked: string;
  mouseLookClick: string;
  keyMapAddLook: string;
  gamepadMap: string;
  gamepadPassthrough: string;
  gamepadMapHint: string;
  gamepadAddHint: string;
  keyMapDialogHint: string;
  mouseSensitivity: string;
  mouseSensitivityMin: string;
  mouseSensitivityMax: string;
  keyMapExport: string;
  keyMapImport: string;
  keyMapImportDone: string;
  keyMapImportError: string;
  displaySettings: string;
  soundSettings: string;
  phoneControl: string;
  menuBack: string;
  gamepadPreset: string;
  gamepadReady: string;
  gamepadPressToWake: string;
  gamepadNowPressed: string;
  joystickCenter: string;
  joystickCenterHint: string;
  mappingMouseButtons: string;
  mappingKeys: string;
  mappingGamepad: string;
  mappingPresets: string;
  mouseLeft: string;
  mouseRight: string;
  mouseMiddle: string;
  mouseButtonHint: string;
  keyMapEmptyHint: string;
  keyMapSettings: string;
  mappingBallLabel: string;
  keyMapAddCombo: string;
  keyMapCapturingCombo: string;
  keyMapComboHint: string;
  connected: string;
  notConnected: string;
  connectFailed: string;
  unsupported: string;
  fullscreenUnavailable: string;
  hint: string;
  steps: {
    fetching: string;
    pushing: string;
    starting: string;
    config: string;
    firstFrame: string;
    playing: string;
  };
}

export interface MirrorMessages {
  features: string[];
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  badges: { live: string; audio: string; browser: string };
  warning: { heading: string; body: string; items: string[] };
  how: { heading: string; lead: string; steps: { title: string; body: string }[] };
  panel: ScrcpyPanelMessages;
  limits: { heading: string; lead: string; items: { title: string; body: string }[] };
  faq: { heading: string; lead: string; items: { q: string; a: string }[] };
  closing: { heading: string; body: string; primary: string; secondary: string };
}

export interface ControlMessages {
  features: string[];
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  badges: { live: string; audio: string; browser: string };
  warning: { heading: string; body: string; items: string[] };
  how: { heading: string; lead: string; steps: { title: string; body: string }[] };
  panel: ScrcpyPanelMessages;
  limits: { heading: string; lead: string; items: { title: string; body: string }[] };
  faq: { heading: string; lead: string; items: { q: string; a: string }[] };
  closing: { heading: string; body: string; primary: string; secondary: string };
}

export interface ToolsMessages {
  index: IndexMessages;
  uninstall: UninstallMessages;
  export: ExportMessages;
  identity: IdentityMessages;
  props: PropsMessages;
  apk: ApkMessages;
  freq: FreqMessages;
  db: DbMessages;
  crash: CrashMessages;
  net: NetMessages;
  battery: BatteryMessages;
  sensor: SensorMessages;
  mirror: MirrorMessages;
  control: ControlMessages;
  game: MirrorMessages;
  common: CommonMessages;
}
