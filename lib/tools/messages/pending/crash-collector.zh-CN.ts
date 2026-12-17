import type { CrashMessages } from "@/lib/tools/messages/types";

export const crashCollectorZhCN: CrashMessages = {
  features: [
    "读取崩溃缓冲区、dropbox 与 tombstone",
    "按真正的成因给崩溃分组",
    "只显示应用自己的栈帧，不显示框架的",
    "导出成 JSON 或 CSV",
  ],
  metaTitle: "不装任何东西也能读安卓崩溃日志",
  metaDescription:
    "从崩溃缓冲区、dropbox 与 tombstone 收集安卓手机的崩溃，按成因而不是按时间归类，读取堆栈并导出。",
  title: "崩溃收集器",
  lead: "手机会记录自己的崩溃。这个工具从系统保存它们的三处把它们收集起来，按成因而不是按时间分组，并且只把属于应用的栈帧摆给你看，而不是框架的那些。",
  badges: {
    readOnly: "不会往手机上写任何东西",
    local: "导出文件在浏览器里生成",
    aggregated: "两百次崩溃通常只是五个 bug",
  },
  warning: {
    heading: "崩溃缓冲区会忘事",
    body: "崩溃缓冲区是个环形缓冲：它完整保留最近几次崩溃，再旧的就被挤掉了。所以一周前崩过的手机，现在可能什么都拿不出来。dropbox 的条目能跨重启保留；tombstone 存的是原生崩溃文件，读取需要 root。",
    items: [
      "崩溃缓冲区只留得下几次崩溃，dropbox 留得更多。",
      "tombstone 需要 root。没有的话工具会照实说明，然后继续做别的。",
      "导出文件里就是崩溃文本本身——包名、栈帧，全都在。发出去之前先看一眼。",
    ],
  },
  how: {
    heading: "它是怎么工作的",
    lead: "分组才是重点，所以值得说一下它怎么分。",
    steps: [
      {
        title: "读三个来源",
        body: "崩溃缓冲区给完整文本，dropbox 给跨重启留下来的那些，tombstone 给原生崩溃——前提是有 root。",
      },
      {
        title: "找到栈顶",
        body: "两个崩溃是不是同一个 bug，看的是第一个属于应用的栈帧是不是同一帧。它上面的框架栈帧每次都一样，说明不了任何问题。",
      },
      {
        title: "按发生频率排序",
        body: "发生了四十次的那个崩溃才值得修，所以分组按它装了多少次崩溃来排。",
      },
    ],
  },
  collect: {
    heading: "崩溃",
    lead: "手机愿意交出来的全部内容，三个来源都算上。",
    connect: "连接手机",
    connectHint: "必须先用 USB 连上手机，才能读任何东西。",
    read: "收集崩溃",
    reading: "收集中……",
    sources: "来源",
    crashBuffer: "崩溃缓冲区",
    dropbox: "Dropbox",
    tombstones: "Tombstone",
    noCrashes: "手机上没有留下任何崩溃记录。",
    needsRoot: "tombstone 放在系统自己的目录里，所以需要 root。",
    source: "来源",
    time: "时间",
    package: "应用",
    summary: "发生了什么",
    occurrences: "发生次数",
    truncated: "最老的那些崩溃已经从缓冲区里掉出去了。",
  },
  group: {
    heading: "分组",
    lead: "每个 bug 一行，附带它发生了多少次。",
    signature: "成因",
    occurrences: "发生次数",
    lastSeen: "最后一次",
    stack: "堆栈",
    appFrames: "属于应用的栈帧才是你能改的那些。",
    copy: "复制",
    copied: "已复制",
    hideSystem: "隐藏系统自己的崩溃",
    showSystem: "显示系统自己的崩溃",
    noStack: "这次崩溃没有带来堆栈。",
  },
  export: {
    heading: "导出",
    lead: "收集到的全部内容，作为一个文件。",
    json: "下载 JSON",
    csv: "下载 CSV",
    exported: "文件已经在你的下载目录里。",
    empty: "还没有可以导出的东西。",
  },
  limits: {
    heading: "它能做什么，不能做什么",
    lead: "每条限制都有原因，搞清楚了能省下一个下午。",
    items: [
      {
        title: "崩溃缓冲区很短",
        body: "它是环形缓冲，多大由手机自己定。手机忙的时候只留得下几次崩溃，安静的时候能多留一些。",
      },
      {
        title: "tombstone 需要 root",
        body: "原生崩溃文件放在 /data/tombstones，shell 用户读不了。没有 root 时工具不会假装那里是空的，而是照实说读不到。",
      },
      {
        title: "从来没进过缓冲区的崩溃就没了",
        body: "被系统内存不足杀掉的进程根本不会留下崩溃记录。那是杀进程，不是崩溃。",
      },
      {
        title: "分组是启发式的",
        body: "按栈顶的应用栈帧相同来归组。一个从不同地方抛出来的 bug，会显示成好几个分组。",
      },
    ],
  },
  faq: {
    heading: "常见问题",
    lead: "面对一堆崩溃时最常被问到的几件事。",
    items: [
      {
        q: "安卓的崩溃日志在哪里？",
        a: "三个地方：崩溃缓冲区，文本最全但会忘；dropbox，能跨重启保留；以及 tombstone，那是原生崩溃文件，需要 root。",
      },
      {
        q: "它怎么判断两个崩溃是同一个？",
        a: "看栈里第一个属于应用的帧。上面的框架帧在每个崩溃里都一样，说明不了问题。",
      },
      {
        q: "读崩溃日志会改手机上的东西吗？",
        a: "不会。所有内容都是读出来的，导出文件在浏览器里用读到的内容拼出来。",
      },
      {
        q: "为什么没有 tombstone？",
        a: "它们在系统自己的目录里，需要 root。没有的时候工具会报告读不到，而不是装作那里没有崩溃。",
      },
    ],
  },
  closing: {
    heading: "试试看",
    body: "把崩溃收上来，看看真正的 bug 其实没几个。",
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
  name: "崩溃收集器",
  summary: "读出手机上的崩溃，并按成因归类。",
  short: "崩溃收集器",
};
