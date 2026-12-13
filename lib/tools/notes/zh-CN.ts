/**
 * Simplified Chinese notes for the catalog entries in `lib/tools/catalog.ts`.
 *
 * The key set must match `lib/tools/notes/en.ts` exactly —
 * `lib/tools/notes.test.ts` fails the build if it does not.
 */
export const NOTES: Record<string, string> = {
  // ── Google 与 Android 核心应用 ─────────────────────────────────────
  "com.google.android.googlequicksearchbox": "Google 搜索栏和语音搜索快捷方式。",
  "com.android.printspooler": "打印后台服务。只有在手机上打印时才需要。",
  "com.google.android.apps.messaging": "Google 信息。短信功能本体在系统镜像里。",
  "com.google.android.apps.docs": "Google 文档、表格和幻灯片。可从 Play 商店重新安装。",
  "com.google.android.apps.photos": "Google 相册，图库和编辑工具。可从 Play 商店重新安装。",
  "com.google.android.apps.maps": "Google 地图，包含离线地图和位置历史。",
  "com.google.android.youtube": "YouTube 应用。可从 Play 商店重新安装。",
  "com.android.chrome": "Google Chrome。如果要移除，请先安装另一个浏览器。",
  "com.android.vending": "Google Play 商店。没有它就无法更新或安装任何应用。",
  "com.google.android.gms": "Google Play 服务。半个 Android 都依赖它，请勿移除。",
  "com.google.android.gsf": "Google 服务框架，账号与同步的支柱，请勿移除。",

  // ── Meta / Facebook 系统组件 ───────────────────────────────────────
  "com.facebook.system": "Facebook 后台服务，会不断替你重新安装 Facebook。",
  "com.facebook.appmanager": "Facebook 应用安装器，会悄悄把 Facebook 装回手机。",
  "com.facebook.services": "Facebook 的遥测与崩溃上报，可以放心移除。",
  "com.facebook.katana": "Facebook 本体。仍然可以从 Play 商店重新安装。",

  // ── Microsoft 与流媒体预装 ─────────────────────────────────────────
  "com.microsoft.skydrive": "OneDrive，微软的云存储客户端。",
  "com.microsoft.office.officehubrow": "会出现在桌面的 Office 启动器图标行。",
  "com.microsoft.office.outlook": "Outlook 邮件与日历。可从 Play 商店重新安装。",
  "com.microsoft.emmx": "旧版 Outlook 应用。若你已用新版，可以移除。",
  "com.amazon.mShop.android.shopping": "亚马逊购物应用。可从 Play 商店重新安装。",
  "com.netflix.mediaclient": "Netflix。可从 Play 商店重新安装。",

  // ── Samsung One UI ─────────────────────────────────────────────────
  "com.samsung.android.bixby.agent": "Bixby 语音助手，默认也接管侧边键。",
  "com.samsung.android.bixby.wakeup": "Bixby 唤醒服务 —— 也就是监听“你好，Bixby”的那个。",
  "com.samsung.android.bixbyvision.framework": "Bixby 视觉，相机里的扫码与识物浮层。",
  "com.samsung.android.visionintelligence": "视觉智能，Bixby 视觉的新名称。",
  "com.samsung.android.app.spage": "Samsung Free，新闻与社交信息流，纯广告。",
  "com.samsung.android.game.gamehome": "游戏启动器，侧边游戏栏和其中的广告。",
  "com.samsung.android.game.gos": "游戏优化服务 —— 为游戏做的性能调优。",
  "com.samsung.android.game.glf": "游戏插件框架，游戏启动器依赖它运行。",
  "com.samsung.android.app.tips": "Tips，预装的帮助内容。",
  "com.samsung.android.spayfw": "Samsung Pay 框架。不再用 Samsung Pay 时它无害。",
  "com.sec.android.easyMover.Agent": "Smart Switch，手机之间互传的工具。",
  "com.mygalaxy": "My Galaxy，Samsung 账号与积分应用。",
  "com.sec.android.app.samsungapps": "Galaxy 应用商店。移除后将无法更新 Samsung 自家应用。",

  // ── 小米 MIUI / HyperOS ────────────────────────────────────────────
  "com.miui.analytics": "小米分析 —— 收集使用数据。第一个该移除的。",
  "com.miui.msa.global": "MSA，MIUI 系统广告服务，会在每个应用里推送广告。",
  "com.miui.bugreport": "小米的问题反馈上报组件。",
  "com.miui.systemAdSolution": "MIUI 广告投放组件。",
  "com.xiaomi.citadservice": "小米广告服务，系统应用靠它显示广告。",
  "com.miui.personalassistant": "桌面助手信息流 —— 快捷方式与广告。",
  "com.xiaomi.joyose": "Joyose，小米的消息推送与统计框架。",
  "com.miui.hybrid": "快应用，无需安装即可启动的小程序。",
  "com.miui.yellowpage": "黄页，本地商家目录。",
  "com.xiaomi.mipicks": "GetApps，小米应用商店。如果你从这里装应用则需要保留。",
  "com.miui.player": "小米音乐。可从 Play 商店重新安装。",
  "com.miui.video": "小米视频。可从 Play 商店重新安装。",
  "com.miui.browser": "小米浏览器。如果要移除，请先安装另一个浏览器。",
  "com.miui.voiceassist": "MIUI 语音助手。",
  "com.xiaomi.market": "小米应用商店。没有它就无法更新小米自家应用。",

  // ── 华为 EMUI / HarmonyOS ──────────────────────────────────────────
  "com.huawei.gamecenter": "GameCenter，华为的游戏中心与云游戏客户端。",
  "com.huawei.android.hwid": "华为账号服务，应用市场与云功能都依赖它。",
  "com.huawei.browser": "华为浏览器。可从 Play 商店重新安装。",
  "com.hicloud.android.clone": "手机克隆，华为的换机工具。",
  "com.huawei.appmarket": "华为应用市场。没有它就无法更新华为应用。",

  // ── OPPO / realme / OnePlus ────────────────────────────────────────
  "com.coloros.browser": "ColorOS 浏览器。可从 Play 商店重新安装。",
  "com.oppo.market": "OPPO 软件商店。如果你从这里装应用则需要保留。",
  "com.heytap.market": "新版 OPPO、realme 和 OnePlus 手机上的应用商店。",

  // ── vivo / iQOO ─────────────────────────────────────────────────────
  "com.vivo.game": "Vivo 游戏中心，侧边游戏栏。",
  "com.vivo.browser": "Vivo 浏览器。可从 Play 商店重新安装。",
  "com.bbk.appmanager": "Vivo 应用商店。如果你从这里装应用则需要保留。",

  // ── Android 核心组件 ───────────────────────────────────────────────
  "com.android.systemui": "System UI —— 状态栏、通知与快捷设置。请勿移除。",
  "com.android.settings": "设置。移除后将无法在手机上做任何设置。",
  "com.android.launcher3": "桌面。移除后将没有任何方式启动应用。",
  "com.android.launcher": "部分 Android 版本上的桌面。",
  "com.android.phone": "拨号与电话应用。",
  "com.android.server.telecom": "Telecom，通话与运营商功能背后的服务。",
  "com.android.shell": "shell 用户。移除它等于让 ADB 失效。",
  "com.android.providers.telephony": "电话内容提供器 —— 联系人与通话记录存储。",
  "com.android.location.fused": "融合定位服务。GPS 与一切基于位置的功能都会失效。",
  "com.android.emergency": "紧急信息与紧急呼叫处理。",
  "com.android.bluetooth": "蓝牙。配对与你的音频设备都会失效。",
  "com.android.bips": "打印系统。只有在手机上打印时才需要。",
  "com.android.simapp": "SIM 卡管理器，配置新卡时使用。",
  "com.android.bookmarkprovider": "浏览器书签提供器。",
  "com.android.wallpaper.livepicker": "动态壁纸选择器。",
  "com.android.virtualization.terminal": "部分 Android 自带的终端应用。",
  "com.android.role.notes.enabled": "系统备忘录使用的角色处理程序。",
};
