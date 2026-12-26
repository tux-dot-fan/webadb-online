import type { MirrorMessages } from "@/lib/tools/messages/types";

export const screenMirrorEn: MirrorMessages = {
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
};

export const index = {
  name: "Screen mirroring",
  summary: "Mirror a phone screen to the computer with sound and full-screen video.",
  short: "Screen mirror",
};
