/**
 * Japanese notes for the catalog entries in `lib/tools/catalog.ts`.
 *
 * The key set must match `lib/tools/notes/en.ts` exactly —
 * `lib/tools/notes.test.ts` fails the build if it does not.
 */
export const NOTES: Record<string, string> = {
  // ── Google と Android のコアアプリ ─────────────────────────────────
  "com.google.android.googlequicksearchbox": "Google の検索バーと音声検索のショートカット。",
  "com.android.printspooler": "印刷スプーラ。印刷するときにだけ必要なコンポーネントです。",
  "com.google.android.apps.messaging": "Google メッセージ。SMS 本体はシステムイメージにあります。",
  "com.google.android.apps.docs": "Google ドキュメント・スプレッドシート・スライド。Play ストアから再インストール可能。",
  "com.google.android.apps.photos": "Google フォト。ギャラリーと編集機能。Play ストアから再インストール可能。",
  "com.google.android.apps.maps": "Google マップ。オフラインマップと位置履歴を含みます。",
  "com.google.android.youtube": "YouTube アプリ。Play ストアから再インストール可能。",
  "com.android.chrome": "Google Chrome。削除する場合は先に別のブラウザを入れてください。",
  "com.android.vending": "Google Play ストア。これがないと更新もインストールもできません。",
  "com.google.android.gms": "Google Play サービス。Android の半分が依存しています。削除しないでください。",
  "com.google.android.gsf": "Google サービスフレームワーク。アカウントと同期の土台なので削除しないでください。",

  // ── Meta / Facebook のシステムコンポーネント ───────────────────────
  "com.facebook.system": "Facebook のバックグラウンドサービス。Facebook を自動で再インストールします。",
  "com.facebook.appmanager": "Facebook アプリマネージャー。Facebook を黙って元に戻します。",
  "com.facebook.services": "Facebook のテレメトリとクラッシュレポート。削除して問題ありません。",
  "com.facebook.katana": "Facebook 本体。Play ストアから再インストールできます。",

  // ── Microsoft とストリーミングのプリインストール ───────────────────
  "com.microsoft.skydrive": "OneDrive、Microsoft のクラウドストレージクライアント。",
  "com.microsoft.office.officehubrow": "ホーム画面に表示される Office ランチャーの行。",
  "com.microsoft.office.outlook": "Outlook のメールとカレンダー。Play ストアから再インストール可能。",
  "com.microsoft.emmx": "旧バージョンの Outlook。新しい方を使っているなら削除できます。",
  "com.amazon.mShop.android.shopping": "Amazon ショッピングアプリ。Play ストアから再インストール可能。",
  "com.netflix.mediaclient": "Netflix。Play ストアから再インストール可能。",

  // ── Samsung One UI ─────────────────────────────────────────────────
  "com.samsung.android.bixby.agent": "Bixby 音声アシスタント。既定ではサイドキーも担当します。",
  "com.samsung.android.bixby.wakeup": "Bixby のウェイクアップサービス。「Hey Bixby」を聞き取る部分です。",
  "com.samsung.android.bixbyvision.framework": "Bixby Vision。カメラ内でQRコードや物体を読み取るオーバーレイ。",
  "com.samsung.android.visionintelligence": "Vision Intelligence。Bixby Vision の新しい名前です。",
  "com.samsung.android.app.spage": "Samsung Free、ニュースとソーシャルフィード。広告だけです。",
  "com.samsung.android.game.gamehome": "ゲームランチャー。サイドのゲームバーとそこにある広告。",
  "com.samsung.android.game.gos": "Game Optimizing Service。ゲーム向けの負荷調整。",
  "com.samsung.android.game.glf": "ゲームプラグイン。ゲームランチャーの土台です。",
  "com.samsung.android.app.tips": "Tips。プリインストールされたヘルプコンテンツ。",
  "com.samsung.android.spayfw": "Samsung Pay のフレームワーク。Samsung Pay を使っていなければ無害です。",
  "com.sec.android.easyMover.Agent": "Smart Switch。端末間のデータ移行ツール。",
  "com.mygalaxy": "My Galaxy。Samsung アカウントとリワードのアプリ。",
  "com.sec.android.app.samsungapps": "Galaxy ストア。削除すると Samsung 独自アプリの更新ができなくなります。",

  // ── Xiaomi MIUI / HyperOS ──────────────────────────────────────────
  "com.miui.analytics": "Mi Analytics。利用状況の収集。最初に削除すべき 1 つです。",
  "com.miui.msa.global": "MSA、MIUI システム広告サービス。すべてのアプリに広告を流します。",
  "com.miui.bugreport": "Xiaomi が診断情報を送るためのバグ報告アップローダー。",
  "com.miui.systemAdSolution": "MIUI の広告配信コンポーネント。",
  "com.xiaomi.citadservice": "Xiaomi の広告サービス。システムアプリの広告表示に使われます。",
  "com.miui.personalassistant": "ホーム画面のアシスタントフィード。ショートカットと広告。",
  "com.xiaomi.joyose": "Joyose、Xiaomi のプッシュと統計のフレームワーク。",
  "com.miui.hybrid": "クイックアプリ。インストールせずに起動できるミニアプリ。",
  "com.miui.yellowpage": "イエローページ。地域内の店舗情報。",
  "com.xiaomi.mipicks": "GetApps、Xiaomi のアプリストア。ここからインストールするなら必要です。",
  "com.miui.player": "Mi ミュージック。Play ストアから再インストール可能。",
  "com.miui.video": "Mi ビデオ。Play ストアから再インストール可能。",
  "com.miui.browser": "Mi ブラウザ。削除する場合は先に別のブラウザを入れてください。",
  "com.miui.voiceassist": "MIUI の音声アシスタント。",
  "com.xiaomi.market": "Mi アプリストア。Xiaomi 独自アプリの更新ができなくなります。",

  // ── Huawei EMUI / HarmonyOS ────────────────────────────────────────
  "com.huawei.gamecenter": "GameCenter。Huawei のゲームランチャーとクラウドゲーム。",
  "com.huawei.android.hwid": "Huawei ID。AppGallery とクラウド機能のアカウント基盤。",
  "com.huawei.browser": "Huawei ブラウザ。Play ストアから再インストール可能。",
  "com.hicloud.android.clone": "Phone Clone。Huawei の端末移行アプリ。",
  "com.huawei.appmarket": "AppGallery。Huawei アプリの更新ができなくなります。",

  // ── OPPO / realme / OnePlus ────────────────────────────────────────
  "com.coloros.browser": "ColorOS ブラウザ。Play ストアから再インストール可能。",
  "com.oppo.market": "OPPO アプリマーケット。ここから入れるなら必要です。",
  "com.heytap.market": "新しい OPPO / realme / OnePlus 端末のアプリストア。",

  // ── vivo / iQOO ────────────────────────────────────────────────────
  "com.vivo.game": "Vivo ゲームセンター。サイドのゲームバー。",
  "com.vivo.browser": "Vivo ブラウザ。Play ストアから再インストール可能。",
  "com.bbk.appmanager": "Vivo アプリストア。ここから入れるなら必要です。",

  // ── Android のコアコンポーネント ────────────────────────────────────
  "com.android.systemui": "System UI。ステータスバー・通知・クイック設定。削除しないでください。",
  "com.android.settings": "設定。削除すると端末で設定変更ができなくなります。",
  "com.android.launcher3": "ホーム画面。削除するとアプリを起動する手段がなくなります。",
  "com.android.launcher": "一部の Android 版のホーム画面。",
  "com.android.phone": "ダイヤルと電話アプリ。",
  "com.android.server.telecom": "Telecom。通話とキャリア機能の土台。",
  "com.android.shell": "shell ユーザー。削除すると ADB 自体が動かなくなります。",
  "com.android.providers.telephony": "テレフォニー ContentProvider。連絡先と通話履歴の保存先。",
  "com.android.location.fused": "Fused location provider。GPS と位置情報機能がすべて止まります。",
  "com.android.emergency": "緊急情報と緊急通報のハンドラ。",
  "com.android.bluetooth": "Bluetooth。ペアリングとオーディオ機器が使えなくなります。",
  "com.android.bips": "印刷システム。印刷するときにだけ必要なコンポーネントです。",
  "com.android.simapp": "SIM マネージャー。新しい SIM を設定するときに使います。",
  "com.android.bookmarkprovider": "ブラウザのブックマークプロバイダ。",
  "com.android.wallpaper.livepicker": "ライブ壁紙のピッカー。",
  "com.android.virtualization.terminal": "一部の Android に同梱されているターミナルアプリ。",
  "com.android.role.notes.enabled": "標準のメモアプリが使うロールハンドラ。",
};
