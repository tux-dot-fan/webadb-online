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
      "为你的安卓手机准备的单用途网页工具。全部在浏览器里运行，通过 USB 直接和手机对话，无需安装，无需注册。",
    title: "把一件事做到位的工具",
    lead: "WebADB 是完整的 ADB 客户端。下面这些是值得单独占一个页面的“小事”：一个问题、一屏界面，告诉你一个不需要先翻论坛帖就能动手的答案。",
    listHeading: "可用工具",
    toolName: "卸载预装应用",
    toolSummary:
      "看清手机出厂时都塞了什么、每个应用到底在做什么，然后不 root、不变砖地把预装应用清掉。",
    tools: {
      "uninstall-preinstalled-apps": {
        name: "卸载预装应用",
        summary:
          "看看手机出厂时带了什么、每个应用到底干什么，然后不 root、不变砖地把预装应用清掉。",
        short: "卸载应用",
      },
      "export-messages": {
        name: "导出聊天记录、短信和通话记录",
        summary:
          "把微信聊天、短信和通话记录从手机导出成 CSV、JSON 或文本——读取和解密都在你自己的浏览器里完成。",
        short: "导出消息",
      },
      "identity-editor": {
        name: "设备身份编辑器",
        summary:
          "读取并修改手机对外声称的身份——机型、品牌、Android ID、序列号、蓝牙名和运营商——改之前自动备份原值。",
        short: "身份编辑器",
      },
      "property-lab": {
        name: "设备属性实验室",
        summary:
          "浏览全部系统属性，搜索、编辑其中改得了的，备份与还原 build.prop，查看 SELinux 模式。",
        short: "属性实验室",
      },
      "apk-analyzer": {
        name: "APK 分析器",
        summary:
          "拖入一个 APK，读出包名、版本、权限、组件、原生代码和签名——在浏览器里解析，绝不上传。",
        short: "APK 分析器",
      },
      "frequency-lab": {
        name: "CPU、GPU、内存与 NPU 频率实验室",
        summary:
          "实时查看每个核心、GPU、内存控制器和 NPU 的频率，锁定到指定频率，画出曲线并导出数据。",
        short: "频率实验室",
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
    metaTitle: "卸载预装应用",
    metaDescription:
      "安全移除安卓手机出厂自带的应用。查看每个预装应用的作用，挑出臃肿的那些，在不用 root 的情况下为当前用户卸载——而且随时可以恢复。",
    title: "卸掉手机出厂时自带的那些应用",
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
          q: "需要 root 吗？",
          a: "不需要。为当前用户卸载是普通权限操作——手机会像对待其它 ADB 操作一样请求你的允许。只有删除系统 APK 才需要 root，而本工具不做这件事。",
        },
        {
          q: "删掉应用会让手机坏掉吗？",
          a: "如果是被工具评为「可以放心移除」的应用，就不会。那几个可能导致手机无法开机的包——桌面、电话服务、紧急信息应用——根本不会出现在可移除列表里。",
        },
        {
          q: "可以撤销吗？",
          a: "可以。为当前用户卸载后 APK 仍留在系统分区，用一条命令就能恢复，应用会原样回来。停用同样可以撤销。",
        },
        {
          q: "这能释放存储空间吗？",
          a: "有一部分。系统分区里的 APK 一直占的是只读分区，从来没占过你的空间。真正省下来的是应用在 /data 里的数据，另外手机会安静很多：不再后台同步，不再有广告网络每小时醒来一次。",
        },
        {
          q: "系统更新会把应用装回来吗？",
          a: "大版本安卓更新会整体替换系统分区，被移除的应用可能在新版本里重新出现。不管你删没删过，这都会发生。小版本更新一般不会动它们。",
        },
        {
          q: "把手机自带的应用商店删掉安全吗？",
          a: "只有在你再也不装任何应用的前提下才安全。删掉应用商店是可行的，也可以撤销，但你会失去把应用装回来的便捷途径，所以工具把它归为「仅限专家操作」而不是「可以放心移除」。",
        },
        {
          q: "你们会看到我手机上有什么吗？",
          a: "只会看到应用列表，而且只在你自己的浏览器标签页里。工具没有后端，也不会对应用包名做任何统计——这个页面即使想发送数据也无处可发。",
        },
        {
          q: "需要数据线吗？还是可以走 Wi-Fi？",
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
    metaTitle: "导出微信聊天记录、短信和通话记录",
    metaDescription:
      "把安卓手机上的微信聊天、短信和通话记录导出成 CSV、JSON 或文本文件——全程在浏览器里完成，不上传任何数据。",
    title: "把手机里的消息导出来",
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
          q: "消息会被传到服务器吗？",
          a: "不会。手机通过 USB 读取，数据库在这个标签页里解密，文件由你的浏览器直接写出。没有任何东西被上传——消息没有，联系人没有，文件索引也没有。",
        },
        {
          q: "为什么微信要 root，短信不用？",
          a: "安卓有意给 ADB shell 账号开放了短信和通话记录的读取权限，所以这两样任何手机都能读。微信的数据库在应用私有目录里，只有 root 能打开。",
        },
        {
          q: "能把消息导回手机吗？",
          a: "短信可以——导入 JSON 导出文件，每条短信保留原来的时间戳。微信不行：往它的加密数据库里写不安全，所以工具只读。",
        },
        {
          q: "该选什么格式？",
          a: "之后还要处理或者再导回去就选 JSON，要在表格软件里看就选 CSV，要直接读就选纯文本。",
        },
        {
          q: "微信密钥用不了怎么办？",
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
    metaTitle: "设备身份编辑器",
    metaDescription:
      "读取并修改安卓手机对外声称的身份信息——机型、品牌、厂商、Android ID、序列号、蓝牙名和运营商——修改前自动备份原值与 build.prop。",
    title: "改掉手机对外的身份",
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
          q: "能撤销吗？",
          a: "能。每次应用修改都会把原来的值和 build.prop 文件备份到手机的 /data/local/tmp/webadb/，同时提供下载。还原按钮会把原值写回去，下载下来的文件在任何电脑上都能用。",
        },
        {
          q: "会不会弄坏 Google 账号？",
          a: "有可能。Play 服务会拿机型和版本指纹去核对，已经有报告说对不上之后 Play 服务无法工作或者不让装应用。如果出现这种情况，先还原备份再重启。",
        },
        {
          q: "为什么机型要 root，Android ID 不用？",
          a: "Android ID 是设置数据库里的一行，shell 用户能写。机型是 ro.* 属性，属性服务开机时读一次之后就不再允许改。",
        },
        {
          q: "我该改哪个值？",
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
    metaTitle: "设备属性实验室",
    metaDescription:
      "浏览手机上的全部安卓系统属性，搜索、编辑其中可以改的，备份与还原 build.prop，查看 SELinux 模式——全部在浏览器里完成。",
    title: "手机身上所有的属性",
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
          body: "ro.* 属性是手机和硬件的身份标识。属性服务在运行时拒绝修改，这个工具不会假装能改。身份编辑器改它们用的是唯一可行的办法：改 build.prop，然后重启。",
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
          q: "为什么有的属性标着只读？",
          a: "因为属性服务开机时读了一次之后就锁死了，ro.* 前缀就是标记。要改只能改它来自的文件——build.prop——然后重启，身份编辑器走的就是这条路。",
        },
        {
          q: "怎么知道一个改动能不能撑过重启？",
          a: "persist.* 属性会由属性服务写进 /data/property/persistent_properties，其他都会被忘掉。工具可以把那个文件显示出来，那是事实，不是承诺。",
        },
        {
          q: "关掉 SELinux 安全吗？",
          a: "不太安全。宽松模式通常是在某个应用行为异常时用来查原因的。它会让手机处于一种任何拿到它的东西都能做更多事的状态，而且会一直这样直到你切回去。当诊断用可以，用完记得切回。",
        },
        {
          q: "这个工具能把手机变砖吗？",
          a: "改内存里的属性不会，手机一重启就忘了。还原 build.prop 可能会，如果文件写坏了，所以备份一定在动手之前做，而且文件是打补丁而不是整份替换。",
        },
        {
          q: "这和身份编辑器有什么区别？",
          a: "身份编辑器改的是构成手机身份的那几个属性——机型、品牌、序列号——而且改得彻底，走 build.prop，带备份和重启。这个是实验室：几百个属性全给你看，包括那些没人起得出名字的，并且能改那些当场就能改的。",
        },
      ],
    },
    closing: {
      heading: "先读，再改",
      body: "读取属性不会改任何东西，只是让你看清楚手机上现在到底是什么样。",
      primary: "打开实验室",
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
    metaTitle: "APK 分析器",
    metaDescription:
      "拖入一个 APK，读出包名、版本、SDK、权限清单、组件、原生库、资源和签名——全部在浏览器里解析，绝不上传。",
    title: "看看 APK 里面是什么",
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
          q: "APK 会被上传到哪儿吗？",
          a: "不会。文件是用浏览器的 File API 读的，在内存里解开。没有上传，这个页面里也没有任何网络代码——你可以打开开发者工具，盯着网络面板用一遍确认。",
        },
        {
          q: "危险权限是什么意思？",
          a: "意思是平台在授予之前会先问用户，因为这个应用可能做一件要紧的事——拍照、读位置、发消息。它不等于这个应用有恶意：很多正经应用也需要相机。",
        },
        {
          q: "我怎么知道一个 APK 安不安全？",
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
    metaTitle: "CPU、GPU、内存与 NPU 频率实验室",
    metaDescription:
      "实时查看每个核心、GPU、内存控制器和 NPU 的当前频率，把它们锁到指定频率，画出曲线并导出数据。",
    title: "看看手机现在跑在多少频率",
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
          q: "为什么 CPU 是 kHz 而 GPU 是 Hz？",
          a: "因为驱动就是这么报的。cpufreq 接口用千赫兹，devfreq 接口用赫兹。工具在画图和导出之前会统一换算成赫兹，所以两边可以比较。",
        },
        {
          q: "什么是簇？",
          a: "大小核或者三核架构的手机，有一组核心共享同一个最高频率。工具按硬件最高频率给核心分组，因为这样的组才值得一起锁。",
        },
        {
          q: "锁频会把手机搞坏吗？",
          a: "硬件不会坏，但也不是没有代价：芯片撑不住的频率会让它变热，而热的手机会降频甚至关机。锁在最高频率以下是安全的，只是变慢。",
        },
        {
          q: "为什么我的手机八个核心，怎么只显示三个 CPU？",
          a: "因为现在的手机是按簇报频率的，不是按核心：同一簇的核心共用一个频率和一个 governor，内核只给这一簇留一组文件。工具显示的就是簇和它覆盖的核心。老手机按核心报，就按核心显示。",
        },
        {
          q: "锁了能撤销吗？",
          a: "能。解锁按钮会恢复锁定之前就在那里的限制，工具把它们留着就是为了这个。",
        },
      ],
    },
    closing: {
      heading: "看它动起来",
      body: "读取频率不会改任何东西，只是让你看到手机在做什么。",
      primary: "打开实验室",
      secondary: "回到工具列表",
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
  },
};