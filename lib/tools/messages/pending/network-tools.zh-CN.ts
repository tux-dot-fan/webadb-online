import type { NetMessages } from "@/lib/tools/messages/types";

export const networkToolsZhCN: NetMessages = {
  features: [
    "所有地址、路由与 DNS 服务器",
    "手机自己看到的无线与蓝牙状态",
    "飞行模式与移动数据，开关之后读回验证",
    "在手机上抓一次包",
  ],
  metaTitle: "在电脑上关掉手机的无线与移动数据",
  metaDescription:
    "读取手机的网络地址、DNS 服务器、无线与蓝牙状态，切换飞行模式、移动数据与无线，用 tcpdump 抓包，并查看 USB 链路——浏览器通过 USB 完成。",
  title: "网络工具",
  lead: "手机对自己的网络知道的一切，以及那些能改变它的开关。有一件事得先说清楚：浏览器打不开原始套接字，所以这个工具读的是、改的是手机自己的网络接口，它没法扮演一个网络客户端。",
  badges: {
    caution: "开关动的是手机，不是浏览器",
    readOnly: "读取不会改变任何东西",
    reversible: "每个开关设完都会读回验证",
  },
  warning: {
    heading: "关掉无线电不是闹着玩的",
    body: "关掉移动数据或者打开飞行模式，可能会打断正在进行的通话、断掉网络共享，还会让手机在恢复之前连不上任何东西。工具在每次切换之后都会读回状态，所以你看到的一定是手机自己的结果。",
    items: [
      "Android 11 及以后，如果电话栈掌握着无线电，飞行模式会被拒绝。",
      "关掉移动数据并不会阻止通过无线进行的上传。它们是两个独立的开关。",
      "飞行模式的退路要写受保护的设置，往往会失败。失败时工具会照实说明。",
    ],
  },
  how: {
    heading: "它是怎么工作的",
    lead: "三个面板，外加一条诚实的限制。",
    steps: [
      {
        title: "读取",
        body: "地址、路由、DNS 服务器、无线与蓝牙状态，以及主机看到的 USB 描述符。全部来自标准命令。",
      },
      {
        title: "切换",
        body: "飞行模式、移动数据、无线。每个开关写完都会读回，显示的是手机自己的回答，而不是工具的假设。",
      },
      {
        title: "抓包",
        body: "tcpdump 跑在手机上，把抓包文件写进 shell 自己的目录，浏览器再通过正在用的这条 USB 链路把它拉回来。",
      },
    ],
  },
  info: {
    heading: "手机知道的东西",
    lead: "用标准命令读出来的清单。",
    read: "读取网络",
    reading: "读取中……",
    addresses: "地址",
    mac: "硬件地址",
    dns: "DNS 服务器",
    wifi: "无线",
    wifiSsid: "网络",
    wifiBssid: "接入点",
    wifiSignal: "信号",
    wifiSpeed: "链路速率",
    wifiFrequency: "频段",
    wifiState: "状态",
    noWifi: "无线是关着的，或者手机没报告。",
    bluetooth: "蓝牙",
    bluetoothState: "状态",
    bluetoothName: "名称",
    noBluetooth: "手机没有报告蓝牙。",
    failed: "手机拒绝了。",
  },
  toggles: {
    heading: "开关",
    lead: "每一个都是写完读回。你看到的就是手机做的。",
    airplane: "飞行模式",
    airplaneState: "状态",
    mobileData: "移动数据",
    dataState: "状态",
    wifi: "无线",
    wifiState: "状态",
    apply: "切换",
    applying: "切换中……",
    applied: "手机接受了。",
    failed: "手机拒绝了。",
    needsRoot: "这台手机上需要 root。",
    noAirplane: "手机没有报告飞行模式。",
  },
  capture: {
    heading: "抓包",
    lead: "tcpdump 跑在手机上，写出的文件由浏览器拉回来。",
    start: "开始抓包",
    stop: "停止",
    capturing: "抓包中……",
    seconds: "秒数",
    saved: "抓包文件已经在手机上。",
    failed: "抓包失败。",
    noTcpdump: "这台手机没有 tcpdump，所以没有可用的抓包工具。",
    needsRoot: "抓包需要一个 shell 往往没有的权限。",
    pull: "下载抓包文件",
    size: "大小",
    noPackets: "什么也没抓到。",
  },
  host: {
    heading: "USB 链路",
    lead: "电脑眼中的这台手机，以及它报上来的身份信息。",
    serial: "序列号",
    model: "型号",
    product: "产品名",
    device: "设备名",
    speed: "速率",
    usb: "USB",
    features: "功能",
    unknown: "手机没说。",
  },
  limits: {
    heading: "它能做什么，不能做什么",
    lead: "浏览器就是限制，而且是很实在的限制。",
    items: [
      {
        title: "它打不开套接字",
        body: "浏览器不能建立原始网络连接，所以 webadb 没法扮演网络客户端。它读的是、改的是手机自己的接口，这完全是另一回事。",
      },
      {
        title: "飞行模式可能被拒绝",
        body: "从 Android 11 起，电话栈可以按住无线电不放，命令会带着错误回来。退路要写受保护的设置并发受保护的广播，通常也会失败。",
      },
      {
        title: "tcpdump 常常根本不在",
        body: "大多数新版本的 Android 都不带它；就算带了，shell 也常常没有抓包所需的权限。工具会先检查，再决定要不要给你这个按钮。",
      },
      {
        title: "移动数据和无线是两回事",
        body: "关掉移动数据不会阻止通过无线进行的上传，关掉无线也不会停掉移动数据。它们是两个开关，管两件事。",
      },
      {
        title: "这里改不了手机的配置",
        body: "工具只读取地址，不会给手机换地址、换路由或换 DNS 服务器。那需要手机自己的设置界面，或者 root。",
      },
    ],
  },
  faq: {
    heading: "常见问题",
    lead: "当你想知道手机到底在干什么时最常被问到的几件事。",
    items: [
      {
        q: "这个工具能让手机发请求吗？",
        a: "不能。浏览器打不开原始套接字，所以 webadb 无法扮演网络客户端。它读的是并配置手机自己的接口。",
      },
      {
        q: "我的手机上为什么没有 tcpdump 按钮？",
        a: "因为这台手机没有 tcpdump。大多数新版本 Android 都不带它；带了的话 shell 也常常缺少抓包权限。工具会先查清楚是这两种里的哪一种，再告诉你。",
      },
      {
        q: "关掉移动数据能同时挡住 Wi-Fi 上的上传吗？",
        a: "不能。它们是两个独立的开关。关掉移动数据只是关掉蜂窝无线电，无线照常工作。",
      },
      {
        q: "我能在电脑上改手机的 IP 地址吗？",
        a: "不能。它只读取地址、路由和 DNS 服务器。给手机换地址要用手机自己的设置界面，或者 root。",
      },
    ],
  },
  closing: {
    heading: "试试看",
    body: "读读手机知道的网络信息，然后切一个开关，看它生效。",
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
  name: "网络工具",
  summary: "在电脑上切换手机的各个无线电开关。",
  short: "网络工具",
};
