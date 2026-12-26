import type { ControlMessages } from "@/lib/tools/messages/types";

export const phoneControlEn: ControlMessages = {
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
};

export const index = {
  name: "Phone control",
  summary: "Control a phone from the computer with the mouse and keyboard, with sound.",
  short: "Phone control",
};
