import type { SensorMessages } from "@/lib/tools/messages/types";

export const sensorSimulatorEn: SensorMessages = {
  features: [
    "List every sensor the phone has",
    "Set a fake GPS position",
    "Walk a mock route through the phone",
    "Switch the sensor service into injection mode",
  ],
  metaTitle: "Mock GPS on Android without installing an app",
  metaDescription:
    "Set a fake GPS position that every app on the phone believes: pick it on a map, search for a place, paste a map link, walk it along a route, and switch the sensor service into data-injection mode. No mock location app, no root.",
  title: "Sensor simulator",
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
};

/**
 * The name, the summary and the short navigation label.
 *
 * They live here rather than in the merge script, so that the
 * script needs no table of tools.
 */
export const index = {
  name: "Sensor simulator",
  summary: "Make the phone think it is somewhere else.",
  short: "Sensor simulator",
};
