import type { NetMessages } from "@/lib/tools/messages/types";

export const networkToolsJa: NetMessages = {
  features: [
    "すべてのアドレス・ルート・DNS サーバー",
    "端末から見た Wi-Fi と Bluetooth の状態",
    "飛行モードとモバイルデータを切り替え、状態を読み戻す",
    "端末側で取ったパケットキャプチャ",
  ],
  metaTitle: "パソコンから端末の無線とモバイルデータを切り替える",
  metaDescription:
    "アドレス、DNS サーバー、Wi-Fi、Bluetooth を確認し、飛行モード、モバイルデータ、Wi-Fi を切り替え、tcpdump でパケットを採取して USB 接続を調べます。ブラウザから USB だけで。",
  title: "ネットワークツール",
  lead: "端末自身のネットワークについて知っていることのすべてと、それを変えるスイッチ。先に断っておくと、ブラウザはソケットを開けません。よってこのツールが触るのは端末のインターフェース — ネットワーククライアントになることはできません。",
  badges: {
    caution: "スイッチが変えるのは端末であってブラウザではない",
    readOnly: "読むだけなら何も変わらない",
    reversible: "スイッチは設定後に必ず読み戻す",
  },
  warning: {
    heading: "無線を切るのは軽いことではない",
    body: "モバイルデータを切ったり飛行モードにしたりすると、鳴っている通話を切ったり、テザリングを落としたり、戻すまで端末が何もつながらなくなることがあります。工具はスイッチを効かせたあとに必ず状態を読み返すので、端末が実際に何をしたかがそのまま見えます。",
    items: [
      "Android 11 以降では、電話の制御が無線を抑えている場合、飛行モードは拒否されます。",
      "モバイルデータを切っても Wi-Fi でのアップロードは止まりません。別々のスイッチです。",
      "飛行モードの回避手段は保護された設定と保護された放送を使うため、二度目に失敗することがよくあります。そのときはそう伝えるだけです。",
    ],
  },
  how: {
    heading: "しくみ",
    lead: "三つのパネルと、ひとつ素直な制限。",
    steps: [
      {
        title: "読む",
        body: "アドレス、ルート、DNS サーバー、Wi-Fi と Bluetooth の状態、そしてホストから見える USB の記述子。すべて標準のコマンドから読みます。",
      },
      {
        title: "切り替える",
        body: "飛行モード、モバイルデータ、Wi-Fi。どれも書き込んだあとに読み返し、表示するのは工具の推測ではなく端末自身の答えです。",
      },
      {
        title: "採取する",
        body: "tcpdump は端末で動き、shell のディレクトリにキャプチャファイルを書きます。ブラウザは、いま使っているのと同じ USB の経路で、そのファイルを引き戻します。",
      },
    ],
  },
  info: {
    heading: "端末が知っていること",
    lead: "標準コマンドで読み取った一覧。",
    read: "ネットワークを読む",
    reading: "読み取り中……",
    addresses: "アドレス",
    mac: "ハードウェアアドレス",
    dns: "DNS サーバー",
    wifi: "Wi-Fi",
    wifiSsid: "ネットワーク",
    wifiBssid: "アクセスポイント",
    wifiSignal: "電波強度",
    wifiSpeed: "リンク速度",
    wifiFrequency: "周波数",
    wifiState: "状態",
    noWifi: "Wi-Fi が切られているか、端末が答えませんでした。",
    bluetooth: "Bluetooth",
    bluetoothState: "状態",
    bluetoothName: "名前",
    noBluetooth: "端末は Bluetooth を報告しませんでした。",
    failed: "端末は答えませんでした。",
  },
  toggles: {
    heading: "スイッチ",
    lead: "どれも書き込んでから読み返します。見えるのは端末がしたことです。",
    airplane: "飛行モード",
    airplaneState: "状態",
    mobileData: "モバイルデータ",
    dataState: "状態",
    wifi: "Wi-Fi",
    wifiState: "状態",
    apply: "切り替える",
    applying: "切り替え中……",
    applied: "端末は受けいれました。",
    failed: "端末は拒否しました。",
    needsRoot: "この端末では root が必要です。",
    noAirplane: "端末は飛行モードを報告しません。",
  },
  capture: {
    heading: "キャプチャ",
    lead: "端末側の tcpdump が書き、ブラウザが引き戻します。",
    start: "キャプチャを始める",
    stop: "止める",
    capturing: "採取中……",
    seconds: "秒数",
    saved: "キャプチャは端末にあります。",
    failed: "キャプチャは失敗しました。",
    noTcpdump: "この端末には tcpdump がありません。採取に使えるものがありません。",
    needsRoot: "採取には shell が持っていないことがある権限が必要です。",
    pull: "キャプチャをダウンロード",
    size: "サイズ",
    noPackets: "何も取れませんでした。",
  },
  host: {
    heading: "USB のつながり",
    lead: "パソコンから見た端末と、端末が名乗っている身元。",
    serial: "シリアル番号",
    model: "モデル",
    product: "プロダクト",
    device: "デバイス",
    speed: "速度",
    usb: "USB",
    features: "機能",
    unknown: "端末は答えませんでした。",
  },
  limits: {
    heading: "できること、できないこと",
    lead: "制限はブラウザであり、その制限は実在するものです。",
    items: [
      {
        title: "ソケットは開けません",
        body: "ブラウザは生のネットワーク接続を作れないので、webadb はネットワーククライアントになれません。端末自身のインターフェースを読み書きするのとは別のことです。",
      },
      {
        title: "飛行モードは拒否されることがあります",
        body: "Android 11 以降、電話の制御が無線を持ち続けることがあります。そのときはコマンドがエラーとともに戻ります。回避手段は保護された設定と保護された放送で、通常はそちらも失敗します。",
      },
      {
        title: "tcpdump はたいていありません",
        body: "新しい Android にはたいてい入っていないうえ、入っていても shell に採取の権限がないことがあります。工具は先に確かめてからボタンを出します。",
      },
      {
        title: "モバイルデータと Wi-Fi は別のスイッチ",
        body: "モバイルデータを切っても Wi-Fi のアップロードは止まりません。Wi-Fi を切ってもモバイルデータは動き続けます。二つのスイッチが二つのことをします。",
      },
      {
        title: "ここでの設定変更はできません",
        body: "工具はアドレスを読みます。新しいアドレス、ルート、DNS サーバーを与えることはしません。端末自身の設定画面か root が必要です。",
      },
    ],
  },
  faq: {
    heading: "よくある質問",
    lead: "端末が実際に何をしているのか知りたいときの質問です。",
    items: [
      {
        q: "このツールは端末にリクエストを送らせますか?",
        a: "できません。ブラウザは生のソケットを開けないので、webadb はネットワーククライアントになれません。端末のインターフェースを読み書きします。",
      },
      {
        q: "なぜ自分の端末には tcpdump のボタンがないのですか?",
        a: "その端末に tcpdump がないからです。新しい Android にはたいてい入っていないうえ、入っていても shell に採取の権限がないことがあります。工具は先に確かめて、どちらなのかを伝えます。",
      },
      {
        q: "モバイルデータを切ると Wi-Fi のアップロードも止まりますか?",
        a: "止まりません。別のスイッチです。モバイルデータを切ると止まるのは携帯電話の電波だけです。Wi-Fi はそのまま動きます。",
      },
      {
        q: "パソコンから端末の IP アドレスを変えられますか?",
        a: "できません。アドレス、ルート、DNS サーバーを読み取るだけです。新しいアドレスを与えるには端末自身の設定画面か root が必要です。",
      },
    ],
  },
  closing: {
    heading: "試してみる",
    body: "端末のネットワーク情報を読み、あるスイッチを切り替えて、変化を見てください。",
    primary: "ツールを開く",
    secondary: "すべてのツール",
  },
};

/**
 * The name, the summary and the short navigation label.
 *
 * They live here rather than in the merge script, so that the
 * script needs no table of tools.
 */
export const index = {
  name: "ネットワークツール",
  summary: "パソコンから端末の無線スイッチを切り替える。",
  short: "ネットワーク",
};
