import type { ToolsMessages } from "./types";

/**
 * Simplified Chinese copy for the tools section.
 *
 * The file is typed as `ToolsMessages`, so a string that exists in the
 * English source but not here is a compile error rather than an
 * English sentence that slipped through.
 */
export const zhCN: ToolsMessages = {
  index: {
    metaTitle: "在浏览器里运行的安卓工具 · WebADB Tools",
    metaDescription:
      "查看应用数据库、读崩溃日志、查电池健康、模拟 GPS、切换手机无线电——这些安卓工具全部跑在浏览器里，通过 USB 连接，不用安装、不用 root、不上传数据。",
    title: "把一件事做到位的工具",
    lead: "这里的每一个工具，都是为了回答一个本来得写一百行 adb 才能回答的问题：这个应用的数据库里有什么、刚才崩在哪里、电池到底有多老、手机以为自己在哪里。",
    listHeading: "你想做什么？",
    categories: {
      mirror: {
        name: "投屏与操作",
        summary: "在电脑上看手机画面，并用键盘鼠标操作手机。",
      },
      inspect: {
        name: "检查与诊断",
        summary: "查看手机正在做什么：应用、数据库、崩溃日志、网络和电池。",
      },
      tune: {
        name: "调整与模拟",
        summary: "改变手机的行为：机型、系统属性、频率和传感器。",
      },
      clean: {
        name: "清理与导出",
        summary: "从手机里移除应用，或把数据导出到电脑。",
      },
    },
    toolName: "卸载预装应用",
    toolSummary:
      "看清手机出厂时都塞了什么、每个应用到底在做什么，然后不 root、不变砖地把预装应用清掉。",
    tools: {
      "uninstall-preinstalled-apps": {
        name: "免 root 卸载预装应用",
        summary:
          "把手机出厂自带的应用去掉，不用 root。",
        short: "卸载预装",
      },
      "export-messages": {
        name: "导出微信聊天记录、短信和通话记录",
        summary:
          "把微信聊天、短信和通话记录导出成文件。",
        short: "导出聊天记录",
      },
      "identity-editor": {
        name: "修改手机机型、品牌和 Android ID",
        summary:
          "让手机报出不同的机型、品牌或 Android ID。",
        short: "改机型",
      },
      "property-lab": {
        name: "查看和修改系统属性 getprop",
        summary:
          "读出全部系统属性，能改的改掉。",
        short: "系统属性",
      },
      "apk-analyzer": {
        name: "APK 解析器（不上传）",
        summary:
          "看清 APK 里有什么，不用上传。",
        short: "APK 解析",
      },
      "frequency-lab": {
        name: "CPU、GPU 频率查看与锁定",
        summary:
          "查看 CPU、GPU 与内存的频率，并锁住。",
        short: "锁频",
      },

      "database-viewer": {
  name: "SQLite 数据库查看器",
  summary: "不 root 也能打开应用数据库并执行 SQL。",
  short: "数据库查看",
},

      "crash-collector": {
  name: "安卓崩溃日志查看器",
  summary: "读出手机上的崩溃，并按成因归类。",
  short: "崩溃日志",
},

      "network-tools": {
  name: "电脑上开关手机网络与飞行模式",
  summary: "在电脑上切换手机的各个无线电开关。",
  short: "网络开关",
},

      "battery-doctor": {
  name: "电池健康度与循环次数检测",
  summary: "看电池有多老，以及谁在耗电。",
  short: "电池健康",
},

      "sensor-simulator": {
  name: "虚拟定位：修改手机的 GPS 位置",
  summary: "让手机以为自己到了别的地方。",
  short: "虚拟定位",
},

      "screen-mirror": {
  name: "手机投屏到电脑",
  summary: "把手机画面和声音投到电脑，支持全屏看视频。",
  short: "手机投屏",
},

      "game-mirror": {
  name: "游戏投屏",
  summary: "在虚拟屏上启动手机游戏，用电脑键盘和鼠标玩。",
  short: "游戏投屏",
},

      "phone-control": {
  name: "电脑控制手机",
  summary: "用电脑的鼠标和键盘控制手机，画面和声音同步显示。",
  short: "控制手机",
},
    }, 
    navHeading: "功能",
    openTool: "打开工具",
    moreHeading: "后面还会有更多工具",
    moreBody:
      "这个分区存在的理由是：有些活儿太小，不值得塞进主应用；又太琐碎，不是一条搜索结果能讲清的。每个工具都有自己的地址、自己的说明和自己的语言。",
    promises: [
      {
        title: "什么都不用装",
        body: "不用装 App、不用装驱动、不用 adb。工具就跑在你已经打开的这个标签页里。",
      },
      {
        title: "设备始终归你",
        body: "命令通过 USB 直接发到手机上。这个页面没有后端，也不会把你的设备信息存到任何地方。",
      },
      {
        title: "动手之前先讲清楚",
        body: "每一个操作都会先告诉你它要执行哪条命令、怎么才能撤销。不会有任何东西在你不知情的情况下被删掉。",
      },
    ],
  },
  uninstall: {
    features: [
      "扫描手机出厂自带的每个应用",
      "看看每个应用是干什么的、有多大",
      "不用 root 也能停用或移除",
      "任何改动都能改回来",
    ],
    metaTitle: "免 root 卸载预装应用，安卓精简不root",
    metaDescription:
      "把手机出厂自带的应用删掉。先看清每个应用在做什么，挑出臃肿的，然后为当前用户卸载——在浏览器里通过 USB 就能做，不用 root，也不用装任何东西。",
    title: "把手机出厂自带的应用去掉",
    lead: "大多数手机都预装了十几个你从没装过的应用：运营商商店、第二个浏览器、三个游戏，还有一个你从没打开过的视频播放器。这个工具会列出手机上真正装了什么、解释每个应用是干什么的，然后把不要的那些删掉。",
    promise:
      "全程通过 USB 在这个标签页里完成。不用 root，不用 recovery 镜像，每一步删除都可以撤销。",
    badges: {
      noRoot: "无需 root",
      reversible: "可恢复",
      noInstall: "无需安装",
      onDevice: "在手机上执行",
    },
    how: {
      heading: "使用步骤",
      lead: "一共三步，只有第一步需要你动手。",
      steps: [
        {
          title: "插上数据线，打开 USB 调试",
          body: "在手机上打开「开发者选项 → USB 调试」，然后连上数据线。第一次连接时手机会问你是否信任这台电脑——点「允许」，并勾上「一律允许」。",
        },
        {
          title: "让工具读取应用列表",
          body: "工具会向设备索取已安装应用的列表，以及每个应用所在的路径。这是一条只读命令，而且完全在你的手机上执行。",
        },
        {
          title: "挑出要删的，动手移除",
          body: "你认得的应用会被标注出它的用途。选好要删的，工具会为当前用户卸载它们——手机照常工作，而且任何一个都能装回来。",
        },
      ],
    },
    scanner: {
      heading: "扫描你的手机",
      lead: "连接设备后即可列出手机上实际安装了什么。列表只保留随系统镜像出厂的应用，因为这些才是这个工具要处理的对象。",
      connect: "连接手机",
      connecting: "等待设备…",
      disconnect: "断开连接",
      scan: "扫描预装应用",
      scanning: "正在读取应用列表…",
      modeLabel: "对所选应用执行什么操作",
      modeRemove: "为当前用户卸载",
      modeDisable: "停用",
      modeHint: "卸载会把应用从桌面移除并停止其运行；系统里的那份仍然留在设备上，所以可以恢复。停用会让应用无法运行，但保留图标和数据。两种都可以撤销。",
      apply: "应用到所选",
      clear: "清空选择",
      selectSafe: "选中安全的那些",
      listHeading: "设备上找到的预装应用",
      emptyDevice:
        "没有匹配到内容。通常意味着手机还没完成开机设置，或者当前连接读不到应用列表。",
      unknownPackage: "不在我们的清单里——删之前你需要先弄清楚它是什么。",
      neverHeading: "这些不要动",
      neverLead:
        "这些包是系统自身依赖的。删掉它们可能导致手机无法开机，所以本工具不会提供移除选项。",
      resultsHeading: "刚刚做了什么",
      undoHeading: "把它们装回来",
      restore: "恢复",
      restoreAll: "全部恢复",
      selected: "已选 {count} 个",
      found: "{count} 个预装应用",
      ok: "成功",
      failed: "失败",
      notOffered: "不提供",
      unsupported:
        "当前浏览器无法访问 USB 设备。请在桌面电脑上使用 Chrome、Edge 或 Opera。",
      connectFailed: "无法连接到手机。",
      privacyNote:
        "不会发送任何应用包名、设备序列号或个人隐私信息。这个页面根本没有后端。",
      removeOne: "移除",
      disableOne: "禁用",
      confirmRemove: "确定移除？",
      confirmDisable: "确定禁用？",
      cancel: "取消",
      working: "处理中…",
      sizeLabel: "安装包大小",
      totalSize: "全部 {count} 个，安装包合计 {size}",
      sizeLoading: "计算中…",
      sizeUnknown: "未知",
      searchPlaceholder: "在这个手机的列表里筛选",
      filterAll: "全部等级",
      noMatch: "这个手机上没有符合筛选条件的应用。",
      progress: "正在处理：{done} / {total}",
      bulkRemove: "移除全部安全项",
      changedSummary: "已处理 {count} 个 · 安装包 {size}",
      choosing: "Chrome 已经弹出了 USB 设备列表，在里面选择你的手机。",
      choosingSlow:
        "没有看到列表？弹窗可能被这个窗口挡住了，或者被 Chrome 拦截了。按 Esc 关掉它，再点一次按钮。",
      checklistTitle: "如果列表里没有你的手机",
      checklist: [
        "打开 USB 调试：设置 → 关于手机 → 连续点七次版本号，然后 开发者选项 → USB 调试。",
        "小米 / HyperOS：还要打开「USB 调试（安全设置）」——只开普通的那个不够。",
        "把手机的 USB 模式从「仅充电」改成「传输文件 / MTP」。",
        "解锁手机，在「允许 USB 调试吗？」提示上点「允许」，并勾选「一律允许使用这台计算机」。",
        "用数据线，并且插在电脑本体的接口上而不是扩展坞。只能充电的线长得一样，但永远连不上。",
        "如果这个手机已经在别的标签页里打开，先关掉那个标签页——USB 接口同时只能被一个页面占用。",
      ],
      retry: "重试",
      reconnecting: "正在重新连接手机…",
      honestNote:
        "上面的数字是安装包体积。只对当前用户移除会释放这个应用的数据和它出厂后下载的更新；原始 APK 仍留在只读系统分区里——这也正是一键恢复能生效的原因。",
    },
    operations: {
      heading: "「卸载」到底做了什么",
      lead: "安卓提供了好几种方式处理预装应用，它们动的东西不同，撤销的难度也不同。本工具用的是第一种。",
      columns: {
        operation: "操作",
        command: "命令",
        effect: "影响范围",
        reverse: "如何撤销",
      },
      offered: "本工具执行的操作",
      notOffered: "此处不提供",
      rows: [
        {
          name: "为当前用户卸载",
          command: "pm uninstall --user 0 <package>",
          effect:
            "只为当前用户移除该应用。APK 仍然留在只读的系统分区里，手机照常工作，设备上的其他用户不受影响。",
          reverse: "pm install-existing --user 0 <package>——应用会带着原来的图标和权限回来。",
          offered: true,
        },
        {
          name: "停用该应用",
          command: "pm disable-user --user 0 <package>",
          effect:
            "应用仍然安装着、数据也保留，但系统拒绝启动它。这是最安全的选择，也最容易撤销。",
          reverse: "pm enable <package>",
          offered: true,
        },
        {
          name: "删除系统 APK",
          command: "pm uninstall <package>（以 root 身份）",
          effect:
            "真的把文件从系统分区里删掉。需要 root，会破坏签名校验，本工具不会这样做。",
          reverse: "只能重刷固件。在大多数手机上这是一扇单向门。",
          offered: false,
        },
        {
          name: "恢复出厂设置",
          command: "pm clear-user-data / recovery wipe",
          effect: "删掉你所有的应用和你添加的所有文件。用大炮打蚊子。",
          reverse: "无法撤销——一切从头开始。",
          offered: false,
        },
      ],
      footnote:
        "一次大版本安卓更新会替换整个系统分区，被移除的应用有可能重新出现。这一点你无法左右，也正因如此，更推荐卸载而不是删除。",
    },
    tiers: {
      heading: "工具如何给应用分级",
      lead: "并不是每个预装应用都该被同等对待。下面的分级与整个「精简安卓」社区通用的说法一致，方便你和其他地方读到的内容对上号。",
      items: [
        {
          name: "可以放心移除",
          description:
            "臃肿应用、试玩游戏、广告网络、预装合作方应用和运营商附赠应用。手机上的其他东西都不依赖它们。",
          consequence:
            "移除它们基本不会影响你使用的任何功能。既能释放空间，也能停止后台的数据流量。",
        },
        {
          name: "移除前请三思",
          description:
            "这可能是你真在用的功能：一款游戏、一套云服务、某个你依赖的运营商应用、厂商自带的助手。",
          consequence: "移除它意味着失去这个功能。决定之前先看看这个应用是做什么的。",
        },
        {
          name: "仅限专家操作",
          description:
            "移除它会以难以挽回的方式改变系统行为，比如应用商店、授权校验，或者手机用来备份的同步服务。",
          consequence: "你是在故意破坏某个功能。请先确认自己知道破坏的是哪一个。",
        },
        {
          name: "绝对不要移除",
          description:
            "系统核心组件：桌面、电话服务、蓝牙、紧急信息应用。手机启动和拨打电话都要靠它们。",
          consequence: "移除这些可能导致手机无法开机。工具不会提供移除选项。",
        },
      ],
    },
    catalog: {
      heading: "这些应用通常是什么",
      lead: "下面是工具能够识别的清单。如果某个应用不在其中，工具会直接说明，而不是猜测——不在清单里的包不会得到任何安全评级。",
      table: {
        app: "应用",
        package: "包名",
        tier: "安全性",
        note: "说明",
        searchLabel: "搜索清单",
        searchPlaceholder: "Facebook、浏览器、游戏…",
        tierLabel: "按安全性筛选",
        allTiers: "全部",
        empty: "清单里没有匹配的结果。",
        count: "显示 {count} / {total} 个应用",
      },
    },
    never: {
      heading: "本工具不会移除的应用",
      lead: "这些应用留在系统分区里，是因为操作系统本身需要它们。移除其中任何一个都有让手机开不了机的风险——所以这里只作参考，在扫描界面里它们是灰的。",
    },
    faq: {
      heading: "大家真正会问的问题",
      lead: "直接给答案，不用去翻论坛。",
      items: [
        {
          q: "免 root 能卸载预装应用吗？",
          a: "不需要。为当前用户卸载是普通权限操作——手机会像对待其它 ADB 操作一样请求你的允许。只有删除系统 APK 才需要 root，而本工具不做这件事。",
        },
        {
          q: "删掉系统应用会让手机变砖吗？",
          a: "如果是被工具评为「可以放心移除」的应用，就不会。那几个可能导致手机无法开机的包——桌面、电话服务、紧急信息应用——根本不会出现在可移除列表里。",
        },
        {
          q: "卸载之后还能装回去吗？",
          a: "可以。为当前用户卸载后 APK 仍留在系统分区，用一条命令就能恢复，应用会原样回来。停用同样可以撤销。",
        },
        {
          q: "卸载预装应用能释放手机存储空间吗？",
          a: "有一部分。系统分区里的 APK 一直占的是只读分区，从来没占过你的空间。真正省下来的是应用在 /data 里的数据，另外手机会安静很多：不再后台同步，不再有广告网络每小时醒来一次。",
        },
        {
          q: "系统更新会把删掉的应用装回来吗？",
          a: "大版本安卓更新会整体替换系统分区，被移除的应用可能在新版本里重新出现。不管你删没删过，这都会发生。小版本更新一般不会动它们。",
        },
        {
          q: "卸载手机自带的应用商店安全吗？",
          a: "只有在你再也不装任何应用的前提下才安全。删掉应用商店是可行的，也可以撤销，但你会失去把应用装回来的便捷途径，所以工具把它归为「仅限专家操作」而不是「可以放心移除」。",
        },
        {
          q: "我的应用列表会被上传吗？",
          a: "只会看到应用列表，而且只在你自己的浏览器标签页里。工具没有后端，也不会对应用包名做任何统计——这个页面即使想发送数据也无处可发。",
        },
        {
          q: "必须用数据线吗，还是可以走无线调试？",
          a: "需要数据线，因为工具通过 WebUSB 连接。WebADB 主应用可以开启无线调试，但这个工具刻意只用 USB 这条路径：它是唯一一条不需要先在手机上设置任何东西的路径。",
        },
      ],
    },
    closing: {
      heading: "随时可以开始",
      body: "插上手机，打开 USB 调试，然后按下按钮。你会先看到完整清单，在任何东西被改动之前。",
      primary: "连接手机",
      secondary: "先看看应用清单",
    },
  },
  export: {
    features: [
      "导出微信聊天、短信和通话记录",
      "CSV、JSON 或纯文本",
      "把短信导回手机",
      "在手机上读取微信数据库",
    ],
    metaTitle: "导出微信聊天记录、短信与通话记录",
    metaDescription:
      "把安卓手机里的微信会话、短信和通话记录导出成 CSV、JSON 或文本。全程在浏览器里通过 USB 完成，不上传任何东西，也不在服务器上解密。",
    title: "把消息从手机里取出来",
    lead: "手机里存着好几年的聊天记录，这些东西在别处根本不存在：微信聊天、短信往来、通话记录。这个工具通过 USB 读取它们，并写成你自己保管的文件——在你的电脑上，用你选的格式。",
    promise:
      "读取和写入都发生在这个浏览器标签页里。没有任何消息正文、联系人姓名或文件索引被上传到服务器。",
    badges: {
      localOnly: "数据留在你的电脑上",
      noInstall: "不用安装任何东西",
      reversible: "可以原样导回去",
    },
    how: {
      heading: "怎么用",
      lead: "连上手机，选要导出的内容，保存文件。",
      steps: [
        {
          title: "连接手机",
          body: "插上数据线，打开 USB 调试，点连接。手机只需要授权一次。",
        },
        {
          title: "选择数据来源",
          body: "短信和通话记录不需要任何特殊权限。微信的数据库在应用的私有目录里，所以这一项需要 root 手机。",
        },
        {
          title: "保存文件",
          body: "要写脚本或者以后再导回去就选 JSON，要在表格里看就选 CSV，要直接读就选纯文本。",
        },
      ],
    },
    panel: {
      heading: "从手机导出",
      lead: "下面的一切都发生在这个标签页里。除非你明确执行导入，手机只会被读取。",
      connect: "连接手机",
      connectHint: "通过 USB 连接，然后选择要导出的内容。",
      tabs: {
        sms: "短信",
        calls: "通话记录",
        wechat: "微信",
      },
      sms: {
        heading: "短信",
        lead: "直接读取手机的短信收件箱、已发送和草稿。",
        read: "读取短信",
        reading: "正在读取短信…",
        count: "{count} 条短信",
        empty: "手机没有返回任何短信。",
        importHeading: "把短信导回去",
        importLead:
          "导入本工具导出的 JSON 文件。每条短信都保留原来的时间戳，所以会回到对话里原来的位置。",
        importFile: "选择 JSON 导出文件",
        importRun: "导入到手机",
        importRunning: "正在导入…",
        importDone: "已导入 {count} 条短信。",
        importFailed: "导入中断：{error}",
        importNotOurFile: "这个文件不是本工具导出的短信文件。",
      },
      calls: {
        heading: "通话记录",
        lead: "所有来电、去电、未接和拒接，以及通话时长。",
        read: "读取通话记录",
        reading: "正在读取通话记录…",
        count: "{count} 条通话",
        empty: "手机没有返回任何通话记录。",
      },
      wechat: {
        heading: "微信聊天记录",
        lead: "微信存在自己加密数据库里的聊天记录，在这个浏览器里解密。",
        rootHeading: "这一项需要 root 手机",
        rootBody:
          "微信的数据库在应用的私有目录里，只有应用本身和 root 能读。打开 root 模式，工具就会通过 ADB 把数据库拉下来，在这里解密。",
        rootEnable: "打开 root 模式",
        rootEnabled: "root 模式已开启",
        keyHeading: "解密密钥",
        keyBody:
          "旧版微信用手机 IMEI 和账号 UIN 推导出的密钥来加密数据库。工具可以自己算出这个密钥；如果你已经有了，也可以直接输入那 7 个字符。",
        keyAuto: "在手机上找密钥",
        keyManual: "我知道密钥",
        keyLabel: "密钥",
        keyPlaceholder: "7 个字符，例如 4bc36a0",
        keyDerived: "已经在手机上找到密钥。",
        keyFailed: "无法从这台手机上算出密钥。",
        read: "读取微信消息",
        reading: "正在读取微信数据库…",
        count: "{count} 条消息",
        empty: "数据库打开了，但里面没有消息。",
        conversations: "{count} 个会话",
        noDatabase: "这台手机上没有找到微信数据库。",
        decryptFailed:
          "数据库没能解密。密钥多半不对，或者这个微信版本用了不一样的存储方式。",
        notRooted: "手机拒绝打开微信的私有目录。请先打开 root 模式再试。",
        mediaHeading: "文件",
        mediaLead:
          "微信还保存着收到过的每一张图片、每一条语音和每一个视频。文件索引可以和消息一起导出。",
        mediaCount: "{count} 个文件",
      },
      download: {
        format: "格式",
        formats: {
          json: "JSON",
          csv: "CSV",
          txt: "纯文本",
        },
        button: "保存文件",
        preparing: "正在准备…",
        done: "已保存。",
      },
      privacy:
        "消息正文、联系人姓名和文件索引都留在这个标签页里。它们从不会被上传，这个页面发出的分析事件也不包含任何消息内容、联系人或设备标识。",
    },
    limits: {
      heading: "这个工具能做什么，不能做什么",
      lead: "先把话说清楚，免得做到一半才发现。",
      items: [
        {
          title: "短信和通话记录不需要 root",
          body: "安卓直接给 ADB shell 账号授予了读取短信和通话记录的权限，所以只要开了 USB 调试，任何手机都能用。",
        },
        {
          title: "微信需要 root 手机",
          body: "它的数据库在应用私有目录里。没有 root 就读不到，也没有别的办法。",
        },
        {
          title: "微信密钥只对旧版本有效",
          body: "8.0.x 及更早的微信用手机 IMEI 和账号 UIN 推导密钥。新版本换了方案，所以你可以自己输入密钥。",
        },
        {
          title: "微信只读，不回写",
          body: "工具绝不往微信数据库里写东西。写坏了账号的聊天记录风险太大，所以不做这个功能。",
        },
        {
          title: "媒体文件只导索引，不复制本体",
          body: "导出文件索引是为了让你知道当时有哪些文件。真正复制媒体文件是另一件事，因为它们同样在私有目录里。",
        },
      ],
    },
    faq: {
      heading: "常见问题",
      lead: "开始之前值得先读的几条。",
      items: [
        {
          q: "导出的微信聊天记录会被上传到服务器吗？",
          a: "不会。手机通过 USB 读取，数据库在这个标签页里解密，文件由你的浏览器直接写出。没有任何东西被上传——消息没有，联系人没有，文件索引也没有。",
        },
        {
          q: "为什么导出微信需要 root，导出短信不需要？",
          a: "安卓有意给 ADB shell 账号开放了短信和通话记录的读取权限，所以这两样任何手机都能读。微信的数据库在应用私有目录里，只有 root 能打开。",
        },
        {
          q: "导出的消息能再导回手机吗？",
          a: "短信可以——导入 JSON 导出文件，每条短信保留原来的时间戳。微信不行：往它的加密数据库里写不安全，所以工具只读。",
        },
        {
          q: "导出微信聊天记录该选哪种格式？",
          a: "之后还要处理或者再导回去就选 JSON，要在表格软件里看就选 CSV，要直接读就选纯文本。",
        },
        {
          q: "微信数据库密钥用不了怎么办？",
          a: "自动推导覆盖的是旧版微信。新版换了方案，查一下你这个版本的密钥，把那 7 个字符输入进来就行。",
        },
      ],
    },
    closing: {
      heading: "插上手机，看看里面到底有什么",
      body: "只要点一下，而且第一次导出通常比你以为的多得多。",
      primary: "打开工具",
      secondary: "回到工具列表",
    },
  },

  identity: {
    features: [
      "修改机型、品牌和厂商",
      "设置 Android ID、序列号和蓝牙名",
      "改运营商名称",
      "每次修改前自动备份原值",
    ],
    metaTitle: "免 root 改手机机型、品牌与 Android ID",
    metaDescription:
      "改一部安卓手机自称是什么：机型、品牌、厂商、Android ID、序列号、蓝牙名称和运营商。每次修改都会先备份，顶部常驻警告说明可能出什么问题。",
    title: "让手机报出另一个机型",
    lead: "型号、品牌、Android ID、序列号——这些信息手机都存着，也都能改。这个工具把它们读出来让你改，改错了还能一键还原。",
    promise:
      "每次修改前都会先备份，每写一次都会读回来确认。不会在没有备份的情况下改动任何东西，也不会把没生效的改动报告成成功。",
    badges: {
      backup: "先备份再修改",
      verifiable: "每次写入都校验",
      reversible: "一键还原",
    },
    warning: {
      heading: "这可能导致手机上的应用出问题",
      body: "这一页上的值就是手机用来标识自己的方式，有些软件靠它决定要不要正常工作。动手之前请先读完这段。",
      items: [
        "Google Play 服务会核对机型和版本指纹。改了之后，Play 服务可能无法工作、无法登录，甚至无法安装任何应用。",
        "银行和支付类应用会核对机型、指纹和 Android ID。机型对不上，它们可能直接拒绝启动。",
        "有些应用靠序列号找授权或已保存的状态。序列号一变，手机就被当成新设备，可能要求重新登录。",
        "有些运营商会根据机型决定启用哪些频段和功能。机型写错可能直接没有信号。",
        "和真实硬件对不上的指纹可能触发安全检查，导致手机开不了机，或者系统更新装不上。",
      ],
    },
    how: {
      heading: "怎么用",
      lead: "读取、修改、应用。备份在中间，改任何东西之前就完成。",
      steps: [
        {
          title: "读取手机",
          body: "工具会把八个值和 build.prop 文件都读出来。这一步不写入任何东西，也不需要 root。",
        },
        {
          title: "改你想要的字段",
          body: "改你关心的字段。需要 root 的字段会标出来，手机不给 root 的时候工具会明确告诉你。",
        },
        {
          title: "应用前先备份",
          body: "当前的值和 build.prop 文件会先复制到 /data/local/tmp/webadb/，然后才开始改，改完再读回来核对。",
        },
      ],
    },
    editor: {
      heading: "身份字段",
      lead: "读取手机、修改字段、应用。读到之前表单是空的。",
      connect: "连接手机",
      connectHint: "通过 USB 连接，读取手机当前的身份信息。",
      read: "读取手机",
      reading: "正在读取…",
      rootOn: "root shell",
      rootOff: "无 root",
      resetpropOn: "可用 resetprop",
      apply: "应用修改",
      applying: "正在应用…",
      restore: "还原备份",
      restoring: "正在还原…",
      restored: "原值已经恢复。",
      downloadBackup: "下载备份文件",
      backupWritten: "备份已写入手机的 {path}。",
      rebootNeeded: "有些改动要重启后才生效。在那之前手机里的还是旧值。",
      unchanged: "没有改动",
      emptyValue: "留空了，所以没有改动。",
      needsRoot: "这个值需要 root shell。请打开 root 模式后重新读取手机。",
      needsRootTag: "需要 root",
      notApplied: "手机接受了写入，但没有回报新的值。",
      notInBuildProp: "手机的 build.prop 里没有这个属性，没有可以改的地方。",
      noBackup: "没有可以还原的备份。",
      fields: {
        device: {
          name: "机型代号",
          placeholder: "例如 raven",
          hint: "内部代号，有些应用会按它匹配。",
        },
        brand: {
          name: "品牌",
          placeholder: "例如 google",
          hint: "桌面和设置里显示的品牌。",
        },
        manufacturer: {
          name: "厂商",
          placeholder: "例如 Google",
          hint: "",
        },
        model: {
          name: "型号",
          placeholder: "例如 Pixel 6 Pro",
          hint: "盒子上印的名字，也是蓝牙名的兜底。",
        },
        androidId: {
          name: "Android ID",
          placeholder: "16 位十六进制",
          hint: "按应用和用户唯一。很多应用要重启后才读到新值。",
        },
        serial: {
          name: "序列号",
          placeholder: "例如 1A231FDEB0031",
          hint: "硬件序列号。改了会让应用把手机当成新设备。",
        },
        bluetoothName: {
          name: "蓝牙名",
          placeholder: "例如 Pixel 6 Pro",
          hint: "别的设备扫描时看到的名字。",
        },
        operator: {
          name: "运营商",
          placeholder: "例如 三星",
          hint: "SIM 卡注册时通信栈会把自己的值写回来。",
        },
      },
      results: {
        ok: "已修改",
        failed: "失败",
        skipped: "已跳过",
      },
    },
    limits: {
      heading: "这个工具能做什么，不能做什么",
      lead: "先把话说清楚，免得做到一半才发现。",
      items: [
        {
          title: "设置里的值不需要 root",
          body: "Android ID 和蓝牙名存在设置数据库里，shell 用户有权写入。运营商名是运行时属性，SELinux 可能拒绝。",
        },
        {
          title: "机型、品牌和序列号需要 root",
          body: "ro.* 属性在开机后就是只读的。要改只能重写 build.prop 后重启，或者用 Magisk 的 resetprop 在内存里覆盖。",
        },
        {
          title: "resetprop 撑不过重启",
          body: "resetprop 只对当前运行的系统有效。手机一重启就恢复成 build.prop 里的值，除非把这个覆盖做成 Magisk 模块。",
        },
        {
          title: "新手机可能拒绝重新挂载",
          body: "改 build.prop 需要把分区挂成可写。系统分区只读或者带验证启动的手机会拒绝，工具会如实报告，不会假装成功。",
        },
        {
          title: "运营商名是移动的目标",
          body: "通信栈每次 SIM 卡注册都会自己写 gsm.operator.alpha，这里的改动常常一分钟内就被覆盖。",
        },
      ],
    },
    faq: {
      heading: "常见问题",
      lead: "动手之前值得先读的几条。",
      items: [
        {
          q: "改完机型能还原回去吗？",
          a: "能。每次应用修改都会把原来的值和 build.prop 文件备份到手机的 /data/local/tmp/webadb/，同时提供下载。还原按钮会把原值写回去，下载下来的文件在任何电脑上都能用。",
        },
        {
          q: "改 Android ID 会弄坏 Google 账号吗？",
          a: "有可能。Play 服务会拿机型和版本指纹去核对，已经有报告说对不上之后 Play 服务无法工作或者不让装应用。如果出现这种情况，先还原备份再重启。",
        },
        {
          q: "为什么改机型要 root，改 Android ID 不用？",
          a: "Android ID 是设置数据库里的一行，shell 用户能写。机型是 ro.* 属性，属性服务开机时读一次之后就不再允许改。",
        },
        {
          q: "我该改哪个系统属性？",
          a: "如果想让某个应用把手机当成另一台设备，它看的是机型和指纹。如果只想改手机自称的名字，改机型和蓝牙名就够了。",
        },
        {
          q: "备份真的在改动之前写好了吗？",
          a: "是的。备份写好并确认之后才会改第一个值。备份写不进去的话，工具会直接停下，什么都不改。",
        },
      ],
    },
    closing: {
      heading: "先读一遍手机",
      body: "读取这一步不会改任何东西，只是让你看清楚即将被覆盖的到底是什么。",
      primary: "打开编辑器",
      secondary: "回到工具列表",
    },
  },

  props: {
    features: [
      "浏览并搜索全部系统属性",
      "改属性并立刻读回验证",
      "备份与还原 build.prop",
      "查看并切换 SELinux 模式",
    ],
    metaTitle: "查看和修改安卓系统属性 getprop",
    metaDescription:
      "浏览手机上每一个 getprop 属性，支持搜索，可改的可以改，build.prop 能备份与还原，SELinux 模式也能查看——都在浏览器里通过 USB 完成。",
    title: "看清每一个系统属性，能改的改掉",
    lead: "getprop 知道关于你手机的几百件事：型号、运营商、无线电、版本、传感器，还有一堆没人起得出名字的设置。这个工具把它们全列出来，可以搜索，也可以改那些改得了的。",
    badges: {
      danger: "危险",
      readOnly: "只读的会标出来",
      backup: "build.prop 先备份",
    },
    warning: {
      heading: "改系统属性可能弄坏手机",
      body: "这些属性里有一部分，是手机用来知道自己是什么、能做什么的。动手之前请先读完这段。",
      items: [
        "ro.* 属性在手机运行时根本改不了。属性服务开机时读一次之后就锁死了，setprop 会直接报 “Read-only property”。",
        "persist.* 属性会写到磁盘，重启后还在。其他属性手机一重启就没了。",
        "运营商相关的属性是通信栈写的，SIM 卡一注册就会覆盖掉。",
        "SELinux 开关关掉的是内核自己的安全检查。设成宽松模式之后，任何拿到手机的东西能做的远不止它该做的。",
        "有些厂商工具或 bootloader 会检查特定属性，值不对可能让手机开不了机，或者系统更新装不上。",
      ],
    },
    how: {
      heading: "怎么用",
      lead: "读取属性、搜索、改掉你要改的那一个。",
      steps: [
        {
          title: "一次读完",
          body: "一条 getprop 命令就能拿到手机所有的属性。列表放在一个可滚动的窗口里，搜索框同时搜名字和值。",
        },
        {
          title: "搜你需要的那个",
          body: "搜索匹配名字或值里的任意一段，所以搜 “bluetooth” 既能找到名字里带它的，也能找到值里写着它的。",
        },
        {
          title: "改完立刻核对",
          body: "写入之后立刻读回来核对。手机拒绝的写入会带着手机自己的原话报成失败。",
        },
      ],
    },
    properties: {
      heading: "属性列表",
      lead: "getprop 知道的一切。只读的那些会标出来，因为手机运行时不会让改它们。",
      connect: "连接手机",
      connectHint: "通过 USB 连接，读取手机上的属性。",
      readAll: "读取全部属性",
      reading: "正在读取…",
      search: "搜索名字和值",
      count: "共 {total} 个，显示 {shown} 个",
      keyColumn: "名字",
      valueColumn: "值",
      kindColumn: "类型",
      kindLabels: {
        "read-only": "只读",
        persistent: "持久",
        volatile: "重启前有效",
      },
      kindHints: {
        "read-only": "开机时读一次就锁死，setprop 改不了。",
        persistent: "会写到磁盘，重启后还在。",
        volatile: "只存在内存里，重启就没了。",
      },
      readOnly: "改不了",
      edit: "编辑",
      save: "保存",
      cancel: "取消",
      written: "已修改",
      failed: "失败",
    },
    buildProp: {
      heading: "build.prop",
      lead: "开机属性来自的那些文件。备份它们是出问题时唯一的退路。",
      paths:
        "会检查：/system/build.prop、/system/product/build.prop、/system/vendor/build.prop、/system/odm/etc/build.prop 和 /system_ext/etc/build.prop。手机自己的分区结构决定哪些存在。",
      backup: "备份 build.prop",
      backingUp: "正在备份…",
      restore: "还原备份",
      restoring: "正在还原…",
      backupWritten: "备份已写入手机的 {path}。",
      noBackup: "没有可以还原的备份。",
      readPersistent: "查看持久属性",
      persistentCount: "已写入磁盘的属性：",
    },
    selinux: {
      heading: "SELinux",
      lead: "内核当前运行的安全模式。",
      danger:
        "SELinux 是内核自己的规矩。宽松模式照样会拦，但只记录不拦截；完全关闭则一点都不拦。无论哪种，手机都更容易被攻击，而且有些专门干坏事的程序就是冲着这个来的。",
      read: "读取模式",
      toPermissive: "切到宽松",
      toEnforcing: "切到强制",
      needsRoot: "切换模式需要 root shell。root 开关在属性面板的上方。",
      confirmBody:
        "要把 SELinux 切成宽松吗？这正是拦住那些行为不正常的应用的开关。用完记得切回去。",
      confirmYes: "是，关掉它",
      confirmNo: "不，别动",
      notApplied: "手机没有改：想要 {wanted}，现在报的是 {after}。",
    },
    limits: {
      heading: "这个工具能做什么，不能做什么",
      lead: "先说清楚。",
      items: [
        {
          title: "只读属性就是只读",
          body: "ro.* 属性是手机和硬件的身份标识。属性服务在运行时拒绝修改，这个工具不会假装能改。改机型改它们用的是唯一可行的办法：改 build.prop，然后重启。",
        },
        {
          title: "不是持久属性，重启就没",
          body: "只有 persist.* 属性会写进 /data/property/persistent_properties。其他属性只在内存里，手机一重启就忘了。",
        },
        {
          title: "运营商属性不归你保管",
          body: "通信栈每次 SIM 卡注册都会写 gsm.operator.alpha，这里的改动通常一分钟内就被冲掉。",
        },
        {
          title: "SELinux 开关需要 root",
          body: "setenforce 只允许 root 执行。手机本身也可能不让改：有些厂商把它锁死，有些则要求先重启到某个模式。",
        },
        {
          title: "还原 build.prop 需要能重新挂载的分区",
          body: "写 /system 意味着把它挂成可写，只读系统分区或者带验证启动的手机会拒绝。工具会如实报告拒绝，不会假装还原成功。",
        },
      ],
    },
    faq: {
      heading: "常见问题",
      lead: "动手之前值得先读的几条。",
      items: [
        {
          q: "为什么有的系统属性写着只读？",
          a: "因为属性服务开机时读了一次之后就锁死了，ro.* 前缀就是标记。要改只能改它来自的文件——build.prop——然后重启，改机型走的就是这条路。",
        },
        {
          q: "怎么知道 setprop 的改动能不能撑过重启？",
          a: "persist.* 属性会由属性服务写进 /data/property/persistent_properties，其他都会被忘掉。工具可以把那个文件显示出来，那是事实，不是承诺。",
        },
        {
          q: "在安卓上关掉 SELinux 安全吗？",
          a: "不太安全。宽松模式通常是在某个应用行为异常时用来查原因的。它会让手机处于一种任何拿到它的东西都能做更多事的状态，而且会一直这样直到你切回去。当诊断用可以，用完记得切回。",
        },
        {
          q: "改系统属性能把手机变砖吗？",
          a: "改内存里的属性不会，手机一重启就忘了。还原 build.prop 可能会，如果文件写坏了，所以备份一定在动手之前做，而且文件是打补丁而不是整份替换。",
        },
        {
          q: "系统属性查看和改机型有什么区别？",
          a: "改机型改的是构成手机身份的那几个属性——机型、品牌、序列号——而且改得彻底，走 build.prop，带备份和重启。这个是查看器：几百个属性全给你看，包括那些没人起得出名字的，并且能改那些当场就能改的。",
        },
      ],
    },
    closing: {
      heading: "先读，再改",
      body: "读取属性不会改任何东西，只是让你看清楚手机上现在到底是什么样。",
      primary: "打开查看器",
      secondary: "回到工具列表",
    },
  },

  apk: {
    features: [
      "读出包名、版本和 SDK 级别",
      "列出全部权限并高亮危险权限",
      "检查 Manifest、资源和原生库",
      "查看签名证书——全在浏览器里",
    ],
    metaTitle: "APK 解析器：查看权限与签名，不上传文件",
    metaDescription:
      "拖入一个 APK，读出包名、版本、SDK 版本、权限、组件、原生库、assets、资源和签名。解析全在浏览器里完成，文件不会离开这台机器。",
    title: "看清 APK 里装了什么",
    lead: "APK 是个压缩包，里面装着一份二进制的清单，大多数人没辙去看。这个工具能正经读出来：包名、版本、每一项权限（危险的会标出来）、组件、原生代码和签名。",
    badges: {
      safe: "安全",
      local: "不出浏览器",
      offline: "可离线使用",
    },
    warning: {
      heading: "这个工具只读不写",
      body: "值得直说，因为 APK 分析工具经常是那种看起来要把文件传上去的。",
      items: [
        "文件是用浏览器自己的 File API 读的，在内存里解开。没有上传，这个页面根本没有任何网络请求。",
        "不会安装、不会运行、不会解压执行。看一个 APK 不会让它跑起来，这个工具也不会试图让它跑起来。",
        "分析显示的是这个应用「要」什么，不是它「做」什么。权限是一次请求，拿到权限的应用也可能用歪。",
      ],
    },
    how: {
      heading: "怎么用",
      lead: "拖一个文件进来，看报告。",
      steps: [
        {
          title: "拖入 APK",
          body: "拖到框里，或者点一下从电脑上选。东西不会离开这台机器。",
        },
        {
          title: "读清单",
          body: "清单是二进制 XML，不是文本。在这里解析它，才拿得到包名、SDK 和权限清单。",
        },
        {
          title: "看剩下的",
          body: "原生库和它们的架构、assets、资源清单，还有签名——谁签的、用的哪一版签名方案。",
        },
      ],
    },
    drop: {
      heading: "把 APK 拖到这里",
      lead: "任何来源的 APK 都可以。不会上传，也不会安装。",
      dropHere: "把 APK 拖到这里",
      orBrowse: "或者点一下选择文件",
      reading: "正在解析…",
      privacy: "文件在浏览器里读取，不会发到任何地方。这个页面没有任何网络代码。",
    },
    identity: {
      heading: "这是什么",
      package: "包名",
      version: "版本",
      sdk: "SDK",
      size: "大小",
      files: "文件数",
      debuggable: "可调试",
      allowBackup: "允许备份",
      yes: "是",
      no: "否",
    },
    permissions: {
      heading: "权限清单",
      count: "共 {total} 项，{dangerous} 项危险",
      permission: "权限",
      group: "用途",
      kind: "类型",
      dangerous: "危险",
      normal: "普通",
      none: "这个应用没有申请任何权限。",
    },
    components: {
      heading: "里面有什么",
      activities: "Activity",
      services: "Service",
      receivers: "广播接收器",
      providers: "内容提供者",
      none: "无。",
    },
    code: {
      heading: "代码和内容",
      architectures: "架构",
      libraries: "原生库",
      noNative: "无——这个应用没有原生代码。",
      assets: "assets",
      noAssets: "这个应用没有打包 assets。",
      resources: "资源",
    },
    signature: {
      heading: "签名",
      schemes: "签名方案",
      subject: "签名者",
      issuer: "签发者",
      validity: "有效期",
      none: "这个文件没有签名，装不上。",
    },
    limits: {
      heading: "这个工具能做什么，不能做什么",
      lead: "先说清楚。",
      items: [
        {
          title: "它读清单，不读代码",
          body: "清单说的是应用「声明」了什么：包名、权限、组件。代码拿到权限之后拿它做什么，是另一回事，这个工具看不出来，也不假装能看出来。",
        },
        {
          title: "应用名通常是一个引用，不是一段文字",
          body: "清单里的 label 一般指向资源表，而不是直接写死。工具会如实报告这个引用，而不是去猜名字。",
        },
        {
          title: "分包应用是几个文件",
          body: "分成几个 APK 发行的应用——主包、语言包、手表包——就是几个文件，每个都得单独拖进来。",
        },
        {
          title: "签名说明的是签名者，不是应用",
          body: "证书告诉你谁签了这个文件。一个公司给很多应用签名用的是同一把钥匙，所以指纹一样说明是同一家发行方，不代表是同一个应用。",
        },
      ],
    },
    faq: {
      heading: "常见问题",
      lead: "动手之前值得先读的几条。",
      items: [
        {
          q: "解析 APK 时文件会被上传吗？",
          a: "不会。文件是用浏览器的 File API 读的，在内存里解开。没有上传，这个页面里也没有任何网络代码——你可以打开开发者工具，盯着网络面板用一遍确认。",
        },
        {
          q: "APK 里的危险权限是什么意思？",
          a: "意思是平台在授予之前会先问用户，因为这个应用可能做一件要紧的事——拍照、读位置、发消息。它不等于这个应用有恶意：很多正经应用也需要相机。",
        },
        {
          q: "安装之前我怎么判断一个 APK 安不安全？",
          a: "这个工具能告诉你它要什么、谁签的。它不能告诉你代码拿这些权限做了什么。这里能查的部分是：发行方是不是你认识的、权限和它宣称的用途对不对得上、指纹是不是你见过的那个。",
        },
        {
          q: "为什么应用名显示成一个引用？",
          a: "因为清单指向资源表，而资源表本身也是另一种二进制格式。工具报告清单里真实写着的东西，而不是去猜。",
        },
      ],
    },
    closing: {
      heading: "丢一个文件看看",
      body: "解析大概一两秒，全部都在你自己的机器上完成。",
      primary: "选一个 APK",
      secondary: "回到工具列表",
    },
  },

  freq: {
    features: [
      "实时查看每个核心、GPU、内存和 NPU 的频率",
      "查出驱动允许哪些频率",
      "锁定部件的频率，也能一键解锁",
      "画出曲线并导出整段记录",
    ],
    metaTitle: "查看并锁定 CPU、GPU 与内存频率",
    metaDescription:
      "实时看到每个核心、GPU、内存控制器和 NPU 的频率，把它们锁在你指定的频率上，画出曲线并导出数据。高通、Exynos、联发科的手机都能用。",
    title: "看着频率，把它锁在你想要的位置",
    lead: "每个核心、GPU、内存控制器和 NPU 都会把频率报给内核，内核也允许你把它们钉住。这个工具把它们全读出来、画成曲线、让你锁到驱动声明支持的任意频率，然后导出整段记录。",
    badges: {
      live: "实时",
      exportable: "CSV 和 JSON",
      reversible: "一键解锁",
    },
    warning: {
      heading: "锁频不是没有代价的",
      body: "把频率钉住，等于让手机跑在它可能撑不住的速度上。锁之前请先读完这段。",
      items: [
        "硬件撑不住的频率就是散热问题。锁在额定频率以上的手机会变热，凉不下来就会降频甚至关机。",
        "GPU 锁在最高频率比让它自己管理要更热、更耗电，电池就是这样被耗坏的。",
        "内存控制器是整机在用的。锁住内存频率可能让整个手机都变慢，因为内存跟不上核心。",
        "把核心锁在额定最高频率以下当然会变慢，这正是目的，但慢了就是慢了。",
        "解锁按钮会把限制恢复成改之前的样子。别人锁过的手机不会被碰到。",
      ],
    },
    how: {
      heading: "怎么用",
      lead: "读取、观察、锁定、导出。",
      steps: [
        {
          title: "读取",
          body: "工具会问手机它有哪些可调频的部件。现在的手机是按「簇」报的，不是按核心——同一簇的核心共用一个频率和一个 governor，内核只给这一簇留一组文件。GPU、内存、NPU 各家的驱动放数字的地方都不一样，所以路径是枚举出来的、文件是找到的，不是猜的。",
        },
        {
          title: "观察",
          body: "每个采样只发一条 shell 命令，一次读完全部节点，所以代价是每拍一次往返，而不是每个核心一次。曲线随着采样实时更新。",
        },
        {
          title: "锁定",
          body: "从驱动报出来的列表里选一个频率钉住。两个限制文件按不会被拒绝的顺序写入，写完再读回来确认是否生效。",
        },
      ],
    },
    overview: {
      heading: "这些部件",
      lead: "读取手机，看看它有哪些可调频的部件。",
      connect: "连接手机",
      connectHint: "通过 USB 连接，读取频率。",
      discover: "读取手机",
      discovering: "正在读取…",
      start: "开始观察",
      stop: "停止观察",
      cores: "核心数",
      coresUnit: "个核心",
      clusters: "簇",
      nodes: "可调频部件",
      samples: "采样数",
      nothingFound: "手机没有报告任何可调频的部件。",
    },
    groups: {
      cpu: "CPU",
      gpu: "GPU",
      dram: "内存",
      npu: "NPU",
      other: "其他部件",
    },
    lock: {
      heading: "锁定频率",
      lead: "每一行是一个部件。从驱动报出来的列表里选一个频率钉住。",
      nodeColumn: "部件",
      nowColumn: "当前",
      rangeColumn: "限制",
      availableColumn: "可设为",
      actionColumn: "操作",
      hardware: "硬件 {min} → {max}",
      pick: "请选择…",
      noList: "这个驱动没有列出频率",
      noLimits: "这个部件没有可以写的频率限制文件，所以锁不了。",
      lock: "锁定",
      locking: "正在锁定…",
      unlock: "解锁",
      unlocking: "正在解锁…",
      locked: "已锁定。",
      notLocked: "手机报的是 {min} → {max}，所以没有锁上。",
      unlocked: "原来的限制已经恢复。",
      needsRoot:
        "锁定需要 root shell，因为这两个限制文件属于 root。root 开关在面板上方。",
    },
    export: {
      heading: "导出",
      lead: "到目前为止的全部采样，所有部件一起。",
      csv: "下载 CSV",
      json: "下载 JSON",
      fast: "每秒 4 次",
      normal: "每秒 1 次",
      slow: "每 2 秒",
      slowest: "每 5 秒",
      hint:
        "CSV 每行一次采样、每列一个部件，频率统一用赫兹，这样 CPU 和 GPU 可以放在同一个文件里。JSON 带着同样的数据，外加部件名称和单位。",
    },
    limits: {
      heading: "这个工具能做什么，不能做什么",
      lead: "先说清楚。",
      items: [
        {
          title: "只有驱动放出来的部件",
          body: "闭源驱动可能把 GPU 频率完全藏起来，有些厂商还会去掉 available_frequencies 列表。工具显示的是内核愿意说的；没显示的，同样也锁不了。",
        },
        {
          title: "锁定是限制，不是命令",
          body: "把最小和最大写成同一个值，是告诉驱动不许跑出这个范围。但有些 governor（有些 performance governor 就是）不理会限制，照样会跑到最大以上。工具显示的是手机报出来的值，不是你要求的值。",
        },
        {
          title: "有些部件根本锁不了",
          body: "有些手机的内存控制器、有些手机的 NPU，那两个限制文件是归厂商守护进程管的而不是归 root，写入会失败。工具会如实报告失败，不会假装成功。",
        },
        {
          title: "解锁只撤销这个工具做过的",
          body: "解锁按钮恢复的是锁定之前就在那里的限制。手机本来就被别的东西锁着的话，那些限制会保留。",
        },
      ],
    },
    faq: {
      heading: "常见问题",
      lead: "动手之前值得先读的几条。",
      items: [
        {
          q: "为什么 CPU 显示 kHz 而 GPU 显示 Hz？",
          a: "因为驱动就是这么报的。cpufreq 接口用千赫兹，devfreq 接口用赫兹。工具在画图和导出之前会统一换算成赫兹，所以两边可以比较。",
        },
        {
          q: "安卓的 CPU 簇（核心分组）是什么？",
          a: "大小核或者三核架构的手机，有一组核心共享同一个最高频率。工具按硬件最高频率给核心分组，因为这样的组才值得一起锁。",
        },
        {
          q: "CPU 锁频会把手机搞坏吗？",
          a: "硬件不会坏，但也不是没有代价：芯片撑不住的频率会让它变热，而热的手机会降频甚至关机。锁在最高频率以下是安全的，只是变慢。",
        },
        {
          q: "我的手机八个核心，怎么只显示三个 CPU？",
          a: "因为现在的手机是按簇报频率的，不是按核心：同一簇的核心共用一个频率和一个 governor，内核只给这一簇留一组文件。工具显示的就是簇和它覆盖的核心。老手机按核心报，就按核心显示。",
        },
        {
          q: "锁频能撤销吗？",
          a: "能。解锁按钮会恢复锁定之前就在那里的限制，工具把它们留着就是为了这个。",
        },
      ],
    },
    closing: {
      heading: "看它动起来",
      body: "读取频率不会改任何东西，只是让你看到手机在做什么。",
      primary: "打开查看器",
      secondary: "回到工具列表",
    },
  },
  db: {
    features: [
      "浏览应用的数据库与数据表",
      "执行只读的 SQL 查询",
      "编辑 SharedPreferences，写前先备份",
      "查看应用的 WebView 数据",
    ],
    metaTitle: "不 root 查看安卓应用的 SQLite 数据库",
    metaDescription:
      "在浏览器里打开安卓应用的 SQLite 数据库，对副本执行只读 SQL，浏览表结构与字段，还能编辑 SharedPreferences（改前先备份）。不用 root，不用装东西。",
    title: "不 root 打开应用的数据库",
    lead: "每个 Android 应用都把数据放在同一个目录里：SQLite 数据库、SharedPreferences 文件，还有 WebView 的配置。这个工具在浏览器里把它们打开。SQL 跑在副本上，所以除非你明确要求，什么都不会写回手机。",
    badges: {
      caution: "需要 root 或调试版应用",
      local: "SQL 在浏览器里执行",
      backup: "写入前先备份",
    },
    warning: {
      heading: "这会读取应用的私有数据，也可能修改它",
      body: "应用的私有目录里放着它的账号、令牌和消息。读一读没有害处，改一改就不是了。偏好设置编辑器改的是应用自己拥有的文件，而正在运行的应用在退出时会用自己内存里的那份覆盖你的修改。",
      items: [
        "改文件之前先把应用停掉——否则你的修改会被覆盖。",
        "每次写入前都会先备份到 /data/local/tmp/webadb/。",
        "没有 root 的话，正式版应用完全读不了。这是 Android 的沙箱。",
        "SQL 是只读的，跑在你浏览器里的副本上，副本用完就丢。",
      ],
    },
    how: {
      heading: "它是怎么工作的",
      lead: "三步，而第三步决定了这件事到底可不可行。",
      steps: [
        {
          title: "选一个应用",
          body: "列表来自手机自己的应用清单。挑一个你想看数据的应用。",
        },
        {
          title: "看它能被怎样访问",
          body: "有 root 时目录可以直接读写。没有 root 时，调试版应用仍然可以用 run-as 读取——它以应用自己的身份执行命令。正式版应用既没有 root 也没有调试标记，就够不着了，工具会直接说明。",
        },
        {
          title: "打开一个文件",
          body: "数据库在 SQL 面板里打开，偏好设置文件在编辑器里打开。数据库会先复制到浏览器，再由和手机上一样的 SQLite 引擎来查询。",
        },
      ],
    },
    app: {
      heading: "选择一个应用",
      lead: "已安装的应用都在这里。可以按名称或包名搜索。",
      connect: "连接手机",
      connectHint: "用 USB 线把手机插上，然后连接。",
      search: "搜索应用",
      searchPlaceholder: "按名称或包名搜索",
      pick: "打开",
      noApps: "没有匹配的应用。",
      accessHeading: "这个应用能被怎样访问",
      accessRoot: "root —— 目录可读可写",
      accessDebuggable: "调试版 —— run-as 可以读它自己的数据",
      accessDenied: "够不着：正式版应用需要 root",
      accessCheck: "检查",
    },
    files: {
      heading: "应用的文件",
      databases: "数据库",
      sharedPrefs: "SharedPreferences",
      webview: "WebView 数据",
      other: "其他文件",
      noFiles: "目录是空的，或者这个应用不在这里放东西。",
      open: "打开",
      back: "返回",
      unreadable:
        "这些不能当数据库读。WebView 的本地存储是一套 LevelDB 数据，不是 SQL 文件。",
    },
    table: {
      heading: "这个数据库",
      tables: "数据表",
      columns: "字段",
      rows: "行",
      empty: "选一张表，或者自己写一句查询。",
      query: "查询",
      queryPlaceholder: "SELECT * FROM messages LIMIT 50",
      run: "执行",
      running: "执行中……",
      queryError: "查询失败。",
      readOnly:
        "只接受读取类的语句。语句跑在浏览器里的副本上，而这份副本永远不会写回手机。",
      value: "值",
      search: "搜索这些行",
      searchPlaceholder: "搜索所有字段",
      noMatch: "没有匹配的行。",
      truncated: "浏览器只显示前几行。用带 LIMIT 的查询来指定要看哪些。",
    },
    prefs: {
      heading: "偏好设置",
      key: "键名",
      value: "值",
      edit: "编辑",
      save: "保存",
      cancel: "取消",
      add: "新增",
      remove: "删除",
      backup:
        "保存会把文件写回手机。写入前先把旧版本复制到 /data/local/tmp/webadb/，写完再读回来确认落盘了。",
      backedUp: "已备份。",
      written: "已保存，并读回验证。",
      failed: "写入失败。",
      empty: "这个文件里没有偏好设置。",
      invalidKey: "键名不能为空。",
    },
    limits: {
      heading: "它能做什么，不能做什么",
      lead: "这些限制来自 Android，不是浏览器。下面每一条都写清了原因。",
      items: [
        {
          title: "正式版应用需要 root",
          body: "应用的私有目录只有应用自己和 root 读得到。调试版可以用 run-as 以应用的身份去读。浏览器里的任何东西都越不过这条线。",
        },
        {
          title: "加密的数据库仍然是加密的",
          body: "有些应用用从自身派生的密钥加密数据库。文件打开就是一团乱码，这个工具不会去试着解密。",
        },
        {
          title: "SQL 永远到不了手机",
          body: "数据库是复制到浏览器里再查询的。改那个副本对手机没有任何影响，所以这里根本不提供写入的入口。",
        },
        {
          title: "正在运行的应用会覆盖你的修改",
          body: "应用把偏好设置放在内存里，改动时才写回文件。在它运行时改文件，它退出时就会用自己那份盖掉你的。得先强制停止它。",
        },
      ],
    },
    faq: {
      heading: "常见问题",
      lead: "打开应用的私有数据之前，人们最常问的几件事。",
      items: [
        {
          q: "不 root 能读取应用数据库吗？",
          a: "正式版需要。调试版不需要：run-as 以应用的身份执行命令，读它自己的数据足够了。面板在打开任何东西之前就会告诉你属于哪一种。",
        },
        {
          q: "我执行的 SQL 会改动我的数据吗？",
          a: "不会。语句跑在浏览器里数据库副本上，面板关闭时副本就被丢掉。另外这里只接受读取类的语句。",
        },
        {
          q: "SharedPreferences 的备份放在哪里？",
          a: "放在手机的 /data/local/tmp/webadb/ 里，和这个工具的其他文件放在一起。那是写入前的副本，可以拿它还原。",
        },
        {
          q: "应用数据库会被上传吗？",
          a: "不会。数据库通过 USB 线取回，在浏览器里查询，既不会发到服务器，也不会发到任何统计服务。",
        },
      ],
    },
    closing: {
      heading: "打开一个数据库",
      body: "选一个应用，看看它的数据能被怎样访问，然后打开你要的那个文件。",
      primary: "打开工具",
      secondary: "全部工具",
    },
  },
  crash: {
    features: [
      "读取崩溃缓冲区、dropbox 与 tombstone",
      "按真正的成因给崩溃分组",
      "只显示应用自己的栈帧，不显示框架的",
      "导出成 JSON 或 CSV",
    ],
    metaTitle: "安卓崩溃日志查看：读取闪退堆栈与 tombstone",
    metaDescription:
      "从崩溃缓冲区、dropbox 与 tombstone 收集安卓手机的崩溃，按成因而不是按时间归类，读取堆栈并导出。",
    title: "按成因读崩溃，而不是按时间",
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
          q: "安卓的崩溃日志（闪退日志）在哪里？",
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
  },
  net: {
    features: [
      "所有地址、路由与 DNS 服务器",
      "手机自己看到的无线与蓝牙状态",
      "飞行模式与移动数据，开关之后读回验证",
      "在手机上抓一次包",
    ],
    metaTitle: "在电脑上开关手机的 Wi-Fi 与移动数据",
    metaDescription:
      "读取手机的网络地址、DNS 服务器、无线与蓝牙状态，切换飞行模式、移动数据与无线，用 tcpdump 抓包，并查看 USB 链路——浏览器通过 USB 完成。",
    title: "在电脑上开关手机的网络",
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
  },
  battery: {
    features: [
      "电量、温度、电压与健康状态",
      "循环次数与电池损耗程度",
      "谁在耗电，按排序列出",
      "模拟低电量，以及充电上限",
    ],
    metaTitle: "查看安卓电池健康度与循环次数",
    metaDescription:
      "读取电池的电量、温度、电压与健康状态，用设计容量算出电池有多老，排出耗电排行，模拟低电量，并在手机支持时设置充电上限。",
    title: "电池到底有多老，是谁在耗电",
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
  },
  sensor: {
    features: [
      "列出手机上的每一个传感器",
      "设置一个假的 GPS 位置",
      "让手机沿着模拟路线走",
      "把传感器服务切到注入模式",
    ],
    metaTitle: "安卓虚拟定位：免 App 模拟 GPS 位置",
    metaDescription:
      "给手机设一个它深信不疑的假 GPS 位置：可以在地图上点、按地名搜、粘贴地图链接、沿路线移动，还能把传感器服务切到数据注入模式。不用模拟定位 App，不用 root。",
    title: "让手机以为自己到了别的地方",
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
          q: "别的应用会看到这个虚拟定位吗？",
          a: "会。这正是测试提供者的用意：它替掉整台手机上的真实定位。工具在停掉它、以及离开页面时都会把它移除。",
        },
        {
          q: "能模拟摇一摇吗？",
          a: "从浏览器里不能。往加速度计注入数值是应用侧的接口，shell 没有对应的命令。工具能做的是把传感器服务切到注入模式，让手机上的测试应用去注入。",
        },
        {
          q: "为什么虚拟定位需要 Android 12？",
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
  },
  mirror: {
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
      gameAdvanced: "高级模式",
      gameAdvancedHint: "在独立虚拟屏上运行游戏，不占用手机屏幕。需要 Android 13 或更高版本。",
      gameVirtualDisplay: "虚拟屏",
      gameApp: "游戏或应用包名",
      gameAppHint: "选择已安装的应用，或输入包名，应用会在虚拟屏上启动。",
      gameAppPlaceholder: "应用包名",
      gameLaunch: "启动",
      gameLaunching: "正在启动…",
      gameAppsLoading: "正在加载应用…",
      gameAppsEmpty: "没有找到第三方应用",
      gameLaunchFailed: "启动应用失败",
      gameResolution: "分辨率",
      gameWidth: "宽",
      gameHeight: "高",
      gameDpi: "密度",
      gameDpiLabel: "像素密度",
      gameResolutionHint: "虚拟屏的像素尺寸和像素密度。1280×720、240 密度 适合大多数游戏；画面卡顿时可以调低。",
      gameRealtime: "实时模式：60 帧 · 每秒 8 兆比特 · 硬件解码 · 音频提前 20 毫秒",
      screenSizeOriginal: "原始",
      screenSizeCustom: "自定义…",
      gamepad: "手柄",
      gamepadHint: "把插在这台电脑上的手柄（USB 或蓝牙）转发到手机。虚拟屏模式下会直接落在虚拟屏里。",
      gamepadNone: "未检测到电脑手柄 — 按一下手柄上的按键",
      gamepadConnected: "手柄",
      gameResolutionTier: "分辨率档位",
      gameAspectRatio: "长宽比",
      ratioNative: "屏幕原生",
      screenSizeCurrent: "当前屏幕",
      screenSizeRestore: "恢复原始分辨率",
      screenSizeRestoreHint: "撤销上次的屏幕尺寸修改，恢复手机原本的分辨率。",
      screenSizeReset: "重置分辨率",
      screenSizeResetHint: "彻底清除屏幕尺寸覆盖，直接执行系统重置，回到面板物理分辨率。",
      ratioMonitor: "电脑显示器",
      computerScreen: "这台电脑",
      done: "完成",
      close: "关闭",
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
  },
  game: {
    features: [
      "手机游戏画面直接显示在浏览器窗口",
      "独立虚拟屏和应用启动器",
      "键盘透传与鼠标控制",
      "只用 USB 线，手机上不装 App",
    ],
    metaTitle: "安卓游戏投屏到电脑：虚拟屏、键盘透传与鼠标控制",
    metaDescription:
      "在电脑浏览器里玩安卓手机游戏。高级模式会在虚拟屏上运行游戏并启动应用；键盘透传把游戏按键直接发送到手机，只需要一根 USB 线。",
    title: "游戏投屏",
    lead: "在电脑浏览器窗口里玩手机游戏。高级模式会打开独立虚拟屏并在上面启动游戏，不占用手机屏幕；键盘透传把游戏按键直接发过去。",
    badges: {
      live: "实时画面与声音",
      audio: "在浏览器内播放",
      browser: "支持 Chrome、Edge、Opera",
    },
    warning: {
      heading: "这是实时游戏画面，不是录屏",
      body: "游戏画面和声音只在当前标签页里实时播放，不会上传到服务器。虚拟屏模式需要 Android 13 或更高版本；长时间游玩会消耗手机电量。",
      items: [
        "请保持手机解锁，并连接好 USB 线。",
        "部分 App 会阻止屏幕采集，只显示黑屏；这是 App 的限制，不是浏览器的问题。",
        "声音需要 Android 11 或更高版本；旧手机只能投画面，没有声音。",
      ],
    },
    how: {
      heading: "使用方法",
      lead: "连接手机、选择游戏，然后开始玩。",
      steps: [
        {
          title: "连接 USB",
          body: "插上手机，允许 USB 调试，然后在浏览器的设备选择框里选中手机。页面通过 WebUSB 与手机通信。",
        },
        {
          title: "开始游戏投屏",
          body: "浏览器会启动投屏服务。打开“高级模式”可以为游戏创建虚拟屏；不打开则镜像手机当前屏幕。手机上不会安装任何 App。",
        },
        {
          title: "启动并游玩",
          body: "在高级模式下选择已安装的应用并点“启动”。打开“键盘透传”可把除 Esc 外的按键发送给游戏；在画面上点击或拖动即可控制。",
        },
      ],
    },
    panel: {
      connect: "连接手机",
      connecting: "等待手机…",
      disconnect: "断开连接",
      start: "开始游戏投屏",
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
      gameAdvanced: "高级模式",
      gameAdvancedHint: "在独立虚拟屏上运行游戏，不占用手机屏幕。需要 Android 13 或更高版本。",
      gameVirtualDisplay: "虚拟屏",
      gameApp: "游戏或应用包名",
      gameAppHint: "选择已安装的应用，或输入包名，应用会在虚拟屏上启动。",
      gameAppPlaceholder: "应用包名",
      gameLaunch: "启动",
      gameLaunching: "正在启动…",
      gameAppsLoading: "正在加载应用…",
      gameAppsEmpty: "没有找到第三方应用",
      gameLaunchFailed: "启动应用失败",
      gameResolution: "分辨率",
      gameWidth: "宽",
      gameHeight: "高",
      gameDpi: "密度",
      gameDpiLabel: "像素密度",
      gameResolutionHint: "虚拟屏的像素尺寸和像素密度。1280×720、240 密度 适合大多数游戏；画面卡顿时可以调低。",
      gameRealtime: "实时模式：60 帧 · 每秒 8 兆比特 · 硬件解码 · 音频提前 20 毫秒",
      screenSizeOriginal: "原始",
      screenSizeCustom: "自定义…",
      gamepad: "手柄",
      gamepadHint: "把插在这台电脑上的手柄（USB 或蓝牙）转发到手机。虚拟屏模式下会直接落在虚拟屏里。",
      gamepadNone: "未检测到电脑手柄 — 按一下手柄上的按键",
      gamepadConnected: "手柄",
      gameResolutionTier: "分辨率档位",
      gameAspectRatio: "长宽比",
      ratioNative: "屏幕原生",
      screenSizeCurrent: "当前屏幕",
      screenSizeRestore: "恢复原始分辨率",
      screenSizeRestoreHint: "撤销上次的屏幕尺寸修改，恢复手机原本的分辨率。",
      screenSizeReset: "重置分辨率",
      screenSizeResetHint: "彻底清除屏幕尺寸覆盖，直接执行系统重置，回到面板物理分辨率。",
      ratioMonitor: "电脑显示器",
      computerScreen: "这台电脑",
      done: "完成",
      close: "关闭",
      connected: "已连接",
      notConnected: "未连接手机",
      connectFailed: "连接失败",
      unsupported: "这个浏览器不能投屏。请使用电脑上较新的 Chrome、Edge 或 Opera。",
      fullscreenUnavailable: "当前浏览器无法进入全屏。",
      hint: "手机需要保持解锁并开启 USB 调试。打开“高级模式”可在虚拟屏上运行游戏。如果手机弹出 USB 调试提示，请点“允许”。手机上不会安装任何东西。",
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
          title: "用鼠标和键盘控制",
          body: "在画面上点击、拖动即可操作游戏。打开“键盘透传”发送按键；高级模式会在虚拟屏上运行游戏，并可帮你启动应用。",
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
          q: "安卓手机游戏投屏到电脑，不安装 App 可以吗？",
          a: "可以。用 USB 连接手机，在 Chrome、Edge 或 Opera 打开这个页面，允许 USB 调试，然后点“开始游戏投屏”。打开“高级模式”可创建虚拟屏并在上面启动游戏；浏览器通过 ADB 临时推送一个服务，手机上不会安装 App。",
        },
        {
          q: "高级模式是做什么的？",
          a: "它会在手机上创建一个虚拟屏，并允许你在虚拟屏上启动已安装的游戏，这样不会占用手机自己的屏幕。需要 Android 13 或更高版本。",
        },
        {
          q: "游戏里可以用电脑键盘吗？",
          a: "可以。打开“键盘透传”后，除 Esc 外的按键都会直接发送到手机，浏览器不会处理快捷键。按 Esc 退出透传。浏览器保留的少数快捷键（例如关闭标签页）网页无法拦截。",
        },
        {
          q: "为什么投屏画面是黑屏？",
          a: "部分 App 出于隐私或版权保护会阻止屏幕采集。退出受保护的 App，或者回到主屏幕，画面就会恢复。",
        },
      ],
    },
    closing: {
      heading: "把手机游戏放到电脑大屏上玩",
      body: "插上 USB 线，打开高级模式，在浏览器里启动游戏即可。",
      primary: "打开游戏投屏",
      secondary: "全部工具",
    },
  },
  control: {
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
      gameAdvanced: "高级模式",
      gameAdvancedHint: "在独立虚拟屏上运行游戏，不占用手机屏幕。需要 Android 13 或更高版本。",
      gameVirtualDisplay: "虚拟屏",
      gameApp: "游戏或应用包名",
      gameAppHint: "选择已安装的应用，或输入包名，应用会在虚拟屏上启动。",
      gameAppPlaceholder: "应用包名",
      gameLaunch: "启动",
      gameLaunching: "正在启动…",
      gameAppsLoading: "正在加载应用…",
      gameAppsEmpty: "没有找到第三方应用",
      gameLaunchFailed: "启动应用失败",
      gameResolution: "分辨率",
      gameWidth: "宽",
      gameHeight: "高",
      gameDpi: "密度",
      gameDpiLabel: "像素密度",
      gameResolutionHint: "虚拟屏的像素尺寸和像素密度。1280×720、240 密度 适合大多数游戏；画面卡顿时可以调低。",
      gameRealtime: "实时模式：60 帧 · 每秒 8 兆比特 · 硬件解码 · 音频提前 20 毫秒",
      screenSizeOriginal: "原始",
      screenSizeCustom: "自定义…",
      gamepad: "手柄",
      gamepadHint: "把插在这台电脑上的手柄（USB 或蓝牙）转发到手机。虚拟屏模式下会直接落在虚拟屏里。",
      gamepadNone: "未检测到电脑手柄 — 按一下手柄上的按键",
      gamepadConnected: "手柄",
      gameResolutionTier: "分辨率档位",
      gameAspectRatio: "长宽比",
      ratioNative: "屏幕原生",
      screenSizeCurrent: "当前屏幕",
      screenSizeRestore: "恢复原始分辨率",
      screenSizeRestoreHint: "撤销上次的屏幕尺寸修改，恢复手机原本的分辨率。",
      screenSizeReset: "重置分辨率",
      screenSizeResetHint: "彻底清除屏幕尺寸覆盖，直接执行系统重置，回到面板物理分辨率。",
      ratioMonitor: "电脑显示器",
      computerScreen: "这台电脑",
      done: "完成",
      close: "关闭",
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
  },
  common: {
    breadcrumbHome: "WebADB",
    breadcrumbTools: "工具",
    backToApp: "返回 WebADB",
    blog: "博客",
    language: "语言",
    themeDark: "切换到深色主题",
    themeLight: "切换到浅色主题",
    risk: {
      safe: "安全",
      caution: "谨慎",
      danger: "危险",
    },
    root: {
      label: "Root",
      off: "root 未开启",
      on: "root 已开启",
      asking: "正在请求手机授权…",
      unavailable: "这台手机无法获取 root",
    },
    sectionName: "WebADB 工具",
  
    related: {
      heading: "常和这个一起用",
      lead: "这几个最常和它一起出现。",
    },},
};