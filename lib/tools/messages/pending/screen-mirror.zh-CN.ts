import type { MirrorMessages } from "@/lib/tools/messages/types";

export const screenMirrorZh: MirrorMessages = {
  features: [
    "手机画面直接显示在浏览器窗口",
    "带声音的全屏视频",
    "只用 USB 线，手机上不装 App",
    "无需安装、无需账号、无需 root",
  ],
  metaTitle: "安卓手机投屏到电脑：全屏看视频、听声音，浏览器直接投",
  metaDescription:
    "在电脑浏览器里把安卓手机投屏到电脑，画面和声音一起传到电脑，可全屏看视频。通过 USB 连接，手机上不用装 App，也不需要 root。",
  title: "手机投屏到电脑",
  lead: "把手机画面和声音放到电脑浏览器里。想看视频、看直播，或者把手机画面全屏展示时，画面和声音都通过同一根 USB 线传到电脑。",
  badges: {
    live: "实时画面与声音",
    audio: "在浏览器内播放",
    browser: "支持 Chrome、Edge、Opera",
  },
  warning: {
    heading: "这是实时投屏，不是录屏",
    body: "画面和声音只在当前标签页里实时播放，不会上传到服务器。长时间投屏会消耗手机电量和 USB 接口供电。",
    items: [
      "请保持手机解锁，并连接好 USB 线。",
      "部分 App 会阻止屏幕采集，只显示黑屏；这是 App 的限制，不是浏览器的问题。",
      "声音需要 Android 11 或更高版本；旧手机只能投画面，没有声音。",
    ],
  },
  how: {
    heading: "使用方法",
    lead: "三步完成，手机上不用安装 App。",
    steps: [
      {
        title: "连接 USB",
        body: "插上手机，允许 USB 调试，然后在浏览器的设备选择框里选中手机。页面通过 WebUSB 与手机通信。",
      },
      {
        title: "开始投屏",
        body: "浏览器把一个小型服务推到手机并启动，随后打开实时视频和音频流。手机上不会安装任何 App。",
      },
      {
        title: "进入全屏",
        body: "点“全屏”铺满显示器，或点“填满浏览器”让画面占满当前标签页；再用音量滑块调节浏览器里的声音。",
      },
    ],
  },
  panel: {
    connect: "连接手机",
    connecting: "等待手机…",
    disconnect: "断开连接",
    start: "开始投屏",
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
    unsupported: "这个浏览器不能投屏。请使用电脑上较新的 Chrome、Edge 或 Opera。",
    fullscreenUnavailable: "当前浏览器无法进入全屏。",
    hint: "手机需要保持解锁并开启 USB 调试。如果手机弹出 USB 调试提示，请点“允许”。手机上不会安装任何东西。",
    steps: {
      fetching: "加载投屏服务",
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
        body: "手机和浏览器通过 USB 线通信。这是本地投屏，不是远程串流，也不需要账号或服务器。",
      },
      {
        title: "默认只观看",
        body: "这个页面默认只查看画面和播放声音。需要输入文字或使用快捷键时，可打开工具栏里的「键盘透传」；其余情况下不会点击、输入或改动手机上的内容。",
      },
      {
        title: "部分 App 拒绝采集",
        body: "银行、视频和受保护的内容可能阻止屏幕采集，投屏会显示黑屏，退出该 App 后即可恢复。",
      },
      {
        title: "声音取决于 Android 版本",
        body: "设备音频从 Android 11 开始支持。旧手机仍然可以投画面，但浏览器收不到声音。",
      },
    ],
  },
  faq: {
    heading: "常见问题",
    lead: "把手机投屏到电脑之前，大家通常会问这些问题。",
    items: [
      {
        q: "安卓手机投屏到电脑，不安装 App 可以吗？",
        a: "可以。用 USB 连接手机，在 Chrome、Edge 或 Opera 打开这个页面，允许 USB 调试，然后点开始投屏。浏览器会通过 ADB 临时推送一个服务，手机上不会安装 App。",
      },
      {
        q: "能把手机上的视频投到电脑上并播放声音吗？",
        a: "可以。页面会在浏览器里播放手机的画面和声音。使用“全屏”或“填满浏览器”，配合音量滑块即可。声音需要 Android 11 或更高版本。",
      },
      {
        q: "投屏会消耗网络流量吗？",
        a: "不会。画面和声音只在手机与浏览器之间的 USB 线上传输，页面不会把屏幕上传到服务器。",
      },
      {
        q: "为什么投屏画面是黑屏？",
        a: "部分 App 出于隐私或版权保护会阻止屏幕采集。退出受保护的 App，或者回到主屏幕，画面就会恢复。",
      },
    ],
  },
  closing: {
    heading: "把手机放到电脑大屏上看",
    body: "插上 USB 线，点开始投屏即可。全程在浏览器里完成，手机上不用装 App。",
    primary: "打开投屏",
    secondary: "全部工具",
  },
};

export const index = {
  name: "手机投屏到电脑",
  summary: "把手机画面和声音投到电脑，支持全屏看视频。",
  short: "手机投屏",
};
