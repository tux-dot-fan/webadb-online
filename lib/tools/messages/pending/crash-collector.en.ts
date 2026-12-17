import type { CrashMessages } from "@/lib/tools/messages/types";

export const crashCollectorEn: CrashMessages = {
  features: [
    "Read the crash buffer, the dropbox and the tombstones",
    "Group the crashes by what actually caused them",
    "Show the app's own frames, not the framework's",
    "Export everything as JSON or CSV",
  ],
  metaTitle: "Read Android crash logs without installing anything",
  metaDescription:
    "Collect the crashes on an Android phone from the crash buffer, the dropbox and the tombstones, group them by the cause instead of the timestamp, read the stack traces and export them.",
  title: "Crash collector",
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
        q: "Does reading the crashes change anything on the phone?",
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
};

/**
 * The name, the summary and the short navigation label.
 *
 * They live here rather than in the merge script, so that the
 * script needs no table of tools.
 */
export const index = {
  name: "Crash collector",
  summary: "Read the crashes on the phone and group them by cause.",
  short: "Crash collector",
};
