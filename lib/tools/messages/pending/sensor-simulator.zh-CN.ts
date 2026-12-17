import type { SensorMessages } from "@/lib/tools/messages/types";

export const sensorSimulatorZhCN: SensorMessages = {
  features: [
    "列出手机上的每一个传感器",
    "设置一个假的 GPS 位置",
    "让手机沿着模拟路线走",
    "把传感器服务切到注入模式",
  ],
  metaTitle: "不装 App 也能模拟安卓 GPS",
  metaDescription:
    "给手机设一个它深信不疑的假 GPS 位置：可以在地图上点、按地名搜、粘贴地图链接、沿路线移动，还能把传感器服务切到数据注入模式。不用模拟定位 App，不用 root。",
  title: "传感器模拟",
  lead: "传感器是手机上你永远看不见的那一部分。这个工具能读出完整清单，能给出一个手机深信不疑的假 GPS 位置，也能把传感器服务切到测试应用注入数值时所用的模式。",
  badges: {
    caution: "假位置对所有应用都生效",
    reversible: "停掉时会把提供者移除",
    version: "模拟 GPS 需要 Android 12",
  },
  warning: {
    heading: "假位置不是私密的",
    body: "测试提供者开着的时候，手机上每一个应用拿到的都是你设的位置——地图、打车、天气，任何一个。会检查国家/地区的支付类应用，看到的也是你输入的那个。",
    items: [
      "停掉它、以及离开这个页面时，提供者都会被移除。",
      "把手机交给别人之前，先把它停掉。",
      "注入模式改变的是所有应用看到的传感器行为，不只是某一个。",
    ],
  },
  how: {
    heading: "它是怎么工作的",
    lead: "两套不同的机制，值得分清楚。",
    steps: [
      {
        title: "读取传感器",
        body: "传感器服务会列出每一个传感器：名称、厂商、量程、分辨率，以及持续运行要花多少电。它也会说明自己当前处于哪种模式。",
      },
      {
        title: "设置位置",
        body: "Android 12 加了测试定位提供者，shell 可以创建它。这个工具先给 shell 授予模拟定位的权限，再创建提供者，然后把它移到你输入的位置。",
      },
      {
        title: "走一条路线",
        body: "加入途经点然后播放。提供者从一个点移到下一个点，手机对每一个点都深信不疑。",
      },
    ],
  },
  sensors: {
    heading: "传感器",
    lead: "服务报告的每一个传感器，以及描述它的那几个数字。",
    read: "读取传感器",
    reading: "读取中……",
    name: "传感器",
    type: "类型",
    vendor: "厂商",
    version: "版本",
    power: "功耗",
    resolution: "分辨率",
    maxRange: "量程",
    noSensors: "没有报告任何传感器。",
    mode: "模式",
    modeNormal: "普通",
    modeInjection: "数据注入",
    modeRestricted: "受限",
    modeUnknown: "未知",
  },
  gps: {
    inputHeading: "让手机以为自己在哪里？",
    inputLead:
      "多数人心里装的是个地方，不是一串数字。可以在地图上点出来、按地名搜、粘贴地图 App 的链接，或者从手机现在的位置开始。",
    methodMap: "地图",
    methodSearch: "地名",
    methodLink: "地图链接",
    methodHere: "手机当前位置",
    methodManual: "经纬度",
    mapHint: "点一下地图，图钉就落在那里。",
    mapLoading: "正在找一个在你的网络里能用的地图服务器……",
    mapNote:
      "地图来自 OpenStreetMap。如果你的网络屏蔽了其中一个瓦片服务器，会自动换一个。它们都看不到与你的手机有关的任何东西。",
    mapFailed: "地图没能加载出来：所有瓦片服务器都被挡住了。其它输入方式仍然可用。",
    mapCredit: "© OpenStreetMap 贡献者",
    searchPlaceholder: "街道地址、城市、地标",
    searchButton: "搜索",
    searchNote:
      "搜索会发给 Photon——一个用 OpenStreetMap 数据做地理编码的服务。它只拿到你输入的字词：没有坐标、没有设备、没有标识。",
    searchEmpty: "没有找到匹配的地方。",
    linkPlaceholder: "粘贴 Google 地图、Apple 地图或 OpenStreetMap 的链接",
    linkButton: "用这个链接",
    linkFailed: "这个链接里没有坐标。",
    hereButton: "用手机自己的位置",
    hereFailed: "手机还不知道自己在哪。",
    nudgeLabel: "微调",
    manualNote: "十进制度数，或者度分秒——37°25'17.4\"N 这样的写法也可以。",
    heading: "假位置",
    lead: "手机深信不疑的测试提供者。你设的位置，每个应用都看得到。",
    provider: "提供者",
    latitude: "纬度",
    longitude: "经度",
    accuracy: "精度",
    set: "设置位置",
    setting: "设置中……",
    applied: "位置已设置。",
    failed: "位置设置失败。",
    route: "路线",
    addPoint: "加入这个点",
    removePoint: "去掉最后一个",
    clearPoints: "清空路线",
    play: "播放",
    stop: "停止",
    playing: "播放中",
    step: "单步",
    points: "途经点",
    noPoints: "路线是空的，先加一个点。",
    enable: "启用提供者",
    disable: "移除提供者",
    enabled: "提供者已移除。",
    needsAndroid12:
      "这台手机的定位服务里没有测试提供者。那个命令是 Android 12 才加的。",
    active: "假的提供者开着，手机上每个应用都看得到它。",
    notEnabled: "假的提供者已经关掉了。",
  },
  injection: {
    heading: "注入模式",
    lead: "shell 能够到的那一半传感器注入。",
    package: "将要注入的那个应用包名",
    placeholder: "com.example.test",
    enable: "切到注入模式",
    disable: "回到普通模式",
    applied: "传感器服务已切换。",
    failed: "传感器服务拒绝了。",
    explain:
      "这会让传感器硬件对某一个包进入数据注入模式。数值仍然只能由那个包自己的应用来提供：注入接口是应用侧的接口，shell 没有任何命令能碰到它。模式是开关，数值是应用的活。",
  },
  shake: {
    heading: "摇一摇",
    lead: "这里没有按钮，而且是有原因的。",
    unavailable: "这里没法模拟摇一摇。",
    reason:
      "要往加速度计或陀螺仪里灌一个数值，用的是一个只有手机上的应用才能调用的接口。浏览器调不了它，shell 也没有对应的命令。模拟器倒是可以，它有自己的控制台——但那个控制台不是 USB 设备，webadb 够不着。",
    alternative:
      "你能做的是把服务切到注入模式，让手机上的测试应用去产生这些数值。上面那个面板做的就是前一半。",
  },
  limits: {
    heading: "它能做什么，不能做什么",
    lead: "这些限制来自平台，每一条都有原因。",
    items: [
      {
        title: "模拟定位需要 Android 12",
        body: "创建测试提供者的命令是 Android 12 才加进定位服务的。更老的手机上，shell 没有办法向定位服务要一个假位置。",
      },
      {
        title: "假位置对所有应用都生效",
        body: "测试提供者会替掉整台手机上的真实定位。这是平台的设计：模拟定位本来就是全局的谎话，平台自己的测试就是这么做的。",
      },
      {
        title: "传感器数值需要应用来给",
        body: "注入接口属于应用，不属于 shell。模式能在这里切换，数值不能。",
      },
      {
        title: "模拟器的传感器控制台够不着",
        body: "模拟器是通过自己的控制台端口回应传感器的控制命令的。webadb 走的是 USB 连到手机，而连模拟器需要一个打不开的套接字。",
      },
    ],
  },
  faq: {
    heading: "常见问题",
    lead: "在让工具对手机撒谎之前，人们最常问的几件事。",
    items: [
      {
        q: "别的应用会看到这个假 GPS 位置吗？",
        a: "会。这正是测试提供者的用意：它替掉整台手机上的真实定位。工具在停掉它、以及离开页面时都会把它移除。",
      },
      {
        q: "能模拟摇一摇吗？",
        a: "从浏览器里不能。往加速度计注入数值是应用侧的接口，shell 没有对应的命令。工具能做的是把传感器服务切到注入模式，让手机上的测试应用去注入。",
      },
      {
        q: "为什么模拟 GPS 需要 Android 12？",
        a: "创建测试定位提供者的命令是 Android 12 才加进定位服务的。在那之前，shell 没有办法向它要一个假位置。",
      },
      {
        q: "这个工具知道手机真正的位置吗？",
        a: "不知道。工具从不读取真实位置——它只设置假位置，再把位置读回来，让你看到服务现在相信什么。",
      },
    ],
  },
  closing: {
    heading: "试试看",
    body: "读一下清单，设一个位置，然后看手机信了。",
    primary: "打开工具",
    secondary: "全部工具",
  },
};

/**
 * The name, the summary and the short navigation label.
 *
 * They live here rather than in the merge script, so that the
 * script needs no table of tools.
 */
export const index = {
  name: "传感器模拟",
  summary: "让手机以为自己到了别的地方。",
  short: "传感器模拟",
};
