import type { BatteryMessages } from "@/lib/tools/messages/types";

export const batteryDoctorEn: BatteryMessages = {
  features: [
    "Charge, temperature, voltage and health",
    "The cycle count and how worn the cells are",
    "What drained the battery, ranked",
    "A fake low battery, and a charge ceiling",
  ],
  metaTitle: "Check Android battery health and cycle count",
  metaDescription:
    "Read the battery's charge, temperature, voltage and health, work out how worn the cells are from the design capacity, rank what drained it, simulate a low battery and set a charge limit where the phone supports one.",
  title: "Battery doctor",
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
};

/**
 * The name, the summary and the short navigation label.
 *
 * They live here rather than in the merge script, so that the
 * script needs no table of tools.
 */
export const index = {
  name: "Battery doctor",
  summary: "See how worn the battery is, and what drained it.",
  short: "Battery doctor",
};
