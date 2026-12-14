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
    metaTitle: "WebADB 工具",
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

  common: {
    backToApp: "返回 WebADB",
    blog: "博客",
    language: "语言",
    themeDark: "切换到深色主题",
    themeLight: "切换到浅色主题",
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
