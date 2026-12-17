import type { DbMessages } from "@/lib/tools/messages/types";

export const databaseViewerZhCN: DbMessages = {
  features: [
    "浏览应用的数据库与数据表",
    "执行只读的 SQL 查询",
    "编辑 SharedPreferences，写前先备份",
    "查看应用的 WebView 数据",
  ],
  metaTitle: "不 root 也能查看应用数据库",
  metaDescription:
    "在浏览器里打开安卓应用的 SQLite 数据库，对副本执行只读 SQL，浏览表结构与字段，还能编辑 SharedPreferences（改前先备份）。不用 root，不用装东西。",
  title: "应用数据库查看器",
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
};

/**
 * The name, the summary and the short navigation label.
 *
 * They live here rather than in the merge script, so that the
 * script needs no table of tools.
 */
export const index = {
  name: "应用数据库查看器",
  summary: "不 root 也能打开应用数据库并执行 SQL。",
  short: "数据库查看器",
};
