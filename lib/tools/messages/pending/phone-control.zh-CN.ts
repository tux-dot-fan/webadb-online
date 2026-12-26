import type { ControlMessages } from "@/lib/tools/messages/types";

export const phoneControlZh: ControlMessages = {
  features: [
    "在电脑上用鼠标点击、拖动和滚动",
    "带声音的全屏画面",
    "返回、主页、最近任务和屏幕旋转按钮",
    "只用 USB，手机上不装 App",
  ],
  metaTitle: "电脑控制安卓手机：浏览器里用鼠标键盘操作，带声音",
  metaDescription:
    "在电脑浏览器里控制安卓手机：鼠标点击、拖动、滚动、键盘输入，以及返回、主页、最近任务和旋转。通过 USB 连接，手机上不用装 App，也不需要 root。",
  title: "电脑控制手机",
  lead: "在电脑上直接操作手机：在投屏画面上点击、拖动、滚动和输入，同时听到手机的声音。浏览器通过同一根 USB 线把操作送回手机。",
  badges: {
    live: "实时画面与声音",
    audio: "在浏览器内播放",
    browser: "支持 Chrome、Edge、Opera",
  },
  warning: {
    heading: "鼠标和键盘会直接操作手机",
    body: "每一次点击和按键都会发送到手机，手机可能打开 App、发送消息或修改设置。输入前请先看清投屏画面。这个页面没有撤销按钮。",
    items: [
      "请保持手机解锁，并连接好 USB 线。",
      "键盘会把文字输入到手机上当前获得焦点的输入框；请先在投屏画面里点中输入框。",
      "声音需要 Android 11 或更高版本；旧手机可以操作画面，但没有声音。",
    ],
  },
  how: {
    heading: "使用方法",
    lead: "连接、启动，然后像放在桌上一样操作手机。",
    steps: [
      {
        title: "连接 USB",
        body: "插上手机，允许 USB 调试，然后在浏览器的设备选择框里选中手机。页面通过 WebUSB 与手机通信。",
      },
      {
        title: "开始控制",
        body: "浏览器把一个小型服务推到手机并启动，随后打开视频、音频和控制流。手机上不会安装任何 App。",
      },
      {
        title: "点击和输入",
        body: "先点一下投屏画面使其获得焦点。用鼠标点击、拖动、滚动，用键盘输入文字，用工具栏完成返回、主页和最近任务。",
      },
    ],
  },
  panel: {
    connect: "连接手机",
    connecting: "等待手机…",
    disconnect: "断开连接",
    start: "开始控制",
    starting: "正在启动…",
    stop: "停止",
    fullscreen: "全屏",
    exitFullscreen: "退出全屏",
    fillBrowser: "填满浏览器",
    exitFill: "退出填满",
    pip: "画中画",
    exitPip: "退出画中画",
    mute: "静音",
    unmute: "取消静音",
    volume: "浏览器音量",
    quality: "画质",
    qualityHint: "画质越低，占用带宽越少，音画更同步。",
    qualityNative: "原始",
    back: "返回",
    home: "主页",
    recents: "最近任务",
    rotate: "旋转",
    screenOff: "关闭屏幕",
    screenOn: "打开屏幕",
    screenOffHint: "关闭手机屏幕以省电，投屏和声音会继续。",
    screenOnHint: "重新点亮手机屏幕。",
    keyboardPassthrough: "键盘透传",
    keyboardPassthroughHint: "除 Esc 外，所有按键直接发送到手机，浏览器不处理快捷键。按 Esc 退出透传。",
    connected: "已连接",
    notConnected: "未连接手机",
    connectFailed: "连接失败",
    unsupported: "这个浏览器不能控制手机。请使用电脑上较新的 Chrome、Edge 或 Opera。",
    fullscreenUnavailable: "当前浏览器无法进入全屏。",
    hint: "请先在画面里点一下，之后键盘输入才会发送到手机。如果手机弹出 USB 调试提示，请点“允许”。手机上不会安装任何东西。",
    steps: {
      fetching: "加载控制服务",
      pushing: "把服务发送到手机",
      starting: "启动串流服务",
      config: "接收视频配置",
      firstFrame: "等待第一帧画面",
      playing: "播放中",
    },
  },
  limits: {
    heading: "能做什么，不能做什么",
    lead: "浏览器和 USB 连接决定了边界。",
    items: [
      {
        title: "走 USB，不走互联网",
        body: "手机和浏览器通过 USB 线通信。它不是通过互联网的远程控制服务，也不需要账号或服务器。",
      },
      {
        title: "一次只能连一台手机",
        body: "WebUSB 一次只能连接一个设备。换手机前请先断开当前设备。",
      },
      {
        title: "部分 App 阻止采集",
        body: "银行、视频和受保护的内容可能阻止屏幕采集，画面会变黑，此时不要盲操作。",
      },
      {
        title: "声音取决于 Android 版本",
        body: "设备音频从 Android 11 开始支持。旧手机仍然可以显示画面和控制，但浏览器收不到声音。",
      },
    ],
  },
  faq: {
    heading: "常见问题",
    lead: "在电脑上控制手机之前，大家通常会问这些问题。",
    items: [
      {
        q: "电脑控制安卓手机，不安装 App 可以吗？",
        a: "可以。用 USB 连接手机，在 Chrome、Edge 或 Opera 打开这个页面，允许 USB 调试，然后点开始控制。浏览器会通过 ADB 临时推送一个服务，手机上不会安装 App。",
      },
      {
        q: "能在电脑上用鼠标和键盘操作手机吗？",
        a: "可以。先点一下投屏画面使其获得焦点，然后用鼠标点击、拖动、滚动，用键盘输入文字。电脑键盘会直接发送文字，不弹出手机上的软键盘。",
      },
      {
        q: "这个功能能通过互联网使用吗？",
        a: "不能。连接只通过手机和浏览器之间的 USB 线，没有远程服务器，也不需要账号。",
      },
      {
        q: "电脑控制手机时有声音吗？",
        a: "Android 11 或更高版本有声音。手机音频会在浏览器里播放，可以静音或调音量。旧手机能显示画面并操作，但没有声音。",
      },
    ],
  },
  closing: {
    heading: "手机留在手边，操作放到桌面",
    body: "连上 USB 线，启动控制，然后用键盘和鼠标操作手机。",
    primary: "打开手机控制",
    secondary: "全部工具",
  },
};

export const index = {
  name: "电脑控制手机",
  summary: "用电脑的鼠标和键盘控制手机，画面和声音同步显示。",
  short: "控制手机",
};
