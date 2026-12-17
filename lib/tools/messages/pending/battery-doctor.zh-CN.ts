import type { BatteryMessages } from "@/lib/tools/messages/types";

export const batteryDoctorZhCN: BatteryMessages = {
  features: [
    "电量、温度、电压与健康状态",
    "循环次数与电池损耗程度",
    "谁在耗电，按排序列出",
    "模拟低电量，以及充电上限",
  ],
  metaTitle: "查看安卓电池健康度与循环次数",
  metaDescription:
    "读取电池的电量、温度、电压与健康状态，用设计容量算出电池有多老，排出耗电排行，模拟低电量，并在手机支持时设置充电上限。",
  title: "电池医生",
  lead: "手机的电池能告诉你的，比状态栏里那个百分比多得多。这个工具读电池自己的数字，算出电池到底有多老，排出谁在耗电，还能让手机说自己快没电了。",
  badges: {
    readOnly: "读取不会改变任何东西",
    caution: "假低电量是整台手机都信的谎",
    reversible: "每个开关都有回来的路",
  },
  warning: {
    heading: "假低电量是整台手机都信的谎",
    body: "平台允许你设定电池报出来的数字。状态栏掉下去，系统弹出低电量警告，屏幕变暗——手机表现得就像马上要关机一样。硬件一点没变，充电也照常。它必须被撤销，所以工具把还原按钮就放在设置按钮旁边。",
    items: [
      "还原按钮就在设置按钮边上。把手机交给别人之前先按它。",
      "充电上限需要 root，而且只在厂商留下了内核充电控制模块的手机上有效。",
      "循环次数与设计容量同样需要 root——shell 用户读不到电源供应类。",
    ],
  },
  how: {
    heading: "它是怎么工作的",
    lead: "四件事，按手机需要配合的程度从低到高排。",
    steps: [
      {
        title: "读数字",
        body: "电池服务会报出电量、温度、电压、电流与健康状态。不花代价，也不需要任何权限。",
      },
      {
        title: "算损耗",
        body: "循环次数与设计容量在电源供应类里，满充容量除以设计容量就是健康度。这一步需要 root。",
      },
      {
        title: "排耗电",
        body: "电池统计服务记着自上次充满电以来每个应用用了多少。它是估算值，工具会照实说明。",
      },
      {
        title: "推边界",
        body: "平台允许你设定电池报出来的数字，内核的充电控制模块允许你设定充到哪里停。前者什么都不需要，后者需要 root 和一台支持它的手机。",
      },
    ],
  },
  status: {
    heading: "电池",
    lead: "手机对自己的电池报出来的数字。",
    read: "读取电池",
    reading: "读取中……",
    level: "电量",
    state: "状态",
    health: "健康",
    temperature: "温度",
    voltage: "电压",
    current: "电流",
    technology: "类型",
    plugType: "充电器",
    capacity: "容量",
    cycleCount: "循环次数",
    chargeFull: "满充容量",
    chargeFullDesign: "设计容量",
    healthPercent: "健康度",
    uptime: "距离上次充满电",
    noSysfs: "循环次数与设计容量放在系统自己的文件里，所以需要 root。",
    failed: "手机拒绝了。",
  },
  drain: {
    heading: "谁在耗电",
    lead: "系统自己估算的每个应用的用量。",
    rank: "排出耗电排行",
    app: "应用",
    uid: "用户",
    wakeups: "唤醒次数",
    score: "占比",
    noData: "手机没有给出排行。",
    estimated: "这是一个估算值。",
    note: "这个估算覆盖的是上次充满电以来的一段时间，而手机对「一个应用值多少电」的判断本身也很粗。",
  },
  simulate: {
    heading: "假低电量",
    lead: "让手机说自己快没电了。这是平台自带的开关。",
    level: "要报告的电量",
    setLevel: "设置",
    resetting: "电池已经恢复正常。",
    reset: "还原",
    applied: "手机现在报的是这个电量。",
    failed: "手机拒绝了。",
    warn: "手机上的一切都信这句话。用完了记得还原。",
  },
  charge: {
    heading: "充电上限",
    lead: "如果内核允许被告知，手机充到哪里停。",
    limit: "上限，百分比",
    setLimit: "设置上限",
    clearLimit: "取消上限",
    node: "写入的节点",
    unsupported: "这台手机没有充电控制节点，所以做不到。",
    needsRoot: "写它需要 root。",
    applied: "上限已设置。",
    failed: "手机拒绝了。",
  },
  limits: {
    heading: "它能做什么，不能做什么",
    lead: "每一条限制都来自平台，不是来自工具。",
    items: [
      {
        title: "低电量只是一个说法",
        body: "手机说自己快没电了，电芯本身没变。充电器照常工作，电池照常充电——只是报出来的数字被盖掉了而已。",
      },
      {
        title: "损耗数据需要 root",
        body: "循环次数与设计容量在电源供应类里，shell 用户读不到。没有 root 时工具会让它们空着，而不是乱填一个数。",
      },
      {
        title: "耗电排行是估算",
        body: "电池统计服务根据一个应用跑了多久、把无线电唤醒多少次来猜它耗了多少电。猜得不错，但终究是猜。",
      },
      {
        title: "充电上限不是到处都有",
        body: "内核的充电控制模块得编进去，而且厂商得没动那个节点。没有的手机，工具会照实说做不到。",
      },
    ],
  },
  faq: {
    heading: "常见问题",
    lead: "在对自己的手机谎报电池之前，人们最常问的几件事。",
    items: [
      {
        q: "模拟低电量会伤到真电池吗？",
        a: "不会。它改的是手机报出来的数字，不是硬件。充电器照样能用，电池照样充——报出来的电平一直被盖住，直到你还原。",
      },
      {
        q: "为什么电池循环次数和损耗是空的？",
        a: "它们在电源供应类里，shell 用户读不到，需要 root。没有 root 时工具就让它们空着。",
      },
      {
        q: "能让手机充到 80% 就停吗？",
        a: "只有当内核带充电控制模块、而且厂商没动那个节点时才可以。工具会检查、写入、再读回验证——做不到的时候也会明说。",
      },
      {
        q: "耗电排行准吗？",
        a: "不准。这是系统自己的估算，依据是每个应用跑了多久、唤醒无线电多少次。",
      },
    ],
  },
  closing: {
    heading: "试试看",
    body: "读读电池，算算它有多老，再看看是谁一直在吃电。",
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
  name: "电池医生",
  summary: "看电池有多老，以及谁在耗电。",
  short: "电池医生",
};
