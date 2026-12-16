#!/usr/bin/env python3
"""Put the problem, not the feature, in the title.

People do not search for "battery doctor". They search for "check
battery cycle count without root", or "read app database without
root", or "mock GPS without installing an app".

So every tool's title says the job it does, and the description says
the job in the words people would use for it — and names the
differentiator: it runs in the browser, over USB, with no install and
no root.

The index page's summaries are rewritten the same way: they say what
the tool is for, not what it does.

Usage:
    python3 scripts/seo-titles.py
"""

import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MESSAGES = os.path.join(ROOT, "lib/tools/messages")
PENDING = os.path.join(MESSAGES, "pending")

# The tools whose copy lives in a pending file, and the block they
# use in the catalogue.
PENDING_TOOLS = {
    "database-viewer": "db",
    "crash-collector": "crash",
    "network-tools": "net",
    "battery-doctor": "battery",
    "sensor-simulator": "sensor",
}
TOOL_BY_BLOCK = {block: tool for tool, block in PENDING_TOOLS.items()}

# The index page keys the tools by their id, not by their block.
INDEX_ID = {
    "uninstall": "uninstall-preinstalled-apps",
    "export": "export-messages",
    "identity": "identity-editor",
    "props": "property-lab",
    "apk": "apk-analyzer",
    "freq": "frequency-lab",
    "db": "database-viewer",
    "crash": "crash-collector",
    "net": "network-tools",
    "battery": "battery-doctor",
    "sensor": "sensor-simulator",
}

CATALOGUE = {
    "en": os.path.join(MESSAGES, "en.ts"),
    "zh-CN": os.path.join(MESSAGES, "zh-CN.ts"),
    "ja": os.path.join(MESSAGES, "ja.ts"),
}

COPY = {
    "uninstall": {
        "en": (
            "Uninstall preinstalled apps without root",
            "Remove the apps your Android phone shipped with. See what each one does, pick the bloatware, and uninstall it for your user profile — from your browser, over USB, with no root and nothing to install.",
        ),
        "zh-CN": (
            "不 root 也能卸载预装应用",
            "把手机出厂自带的应用删掉。先看清每个应用在做什么，挑出臃肿的，然后为当前用户卸载——在浏览器里通过 USB 就能做，不用 root，也不用装任何东西。",
        ),
        "ja": (
            "root なしでプリインストールアプリを外す",
            "端末に最初から入っているアプリを見て、何をするアプリか確かめ、不要なものを選んで自分のユーザープロファイルごと削除します。ブラウザから USB だけで、root もインストールも要りません。",
        ),
    },
    "export": {
        "en": (
            "Export WeChat chats, SMS and call logs",
            "Pull WeChat conversations, SMS messages and call logs off an Android phone into CSV, JSON or text. It runs in your browser over USB: nothing is uploaded, and nothing is decrypted on a server.",
        ),
        "zh-CN": (
            "导出微信聊天记录、短信与通话记录",
            "把安卓手机里的微信会话、短信和通话记录导出成 CSV、JSON 或文本。全程在浏览器里通过 USB 完成，不上传任何东西，也不在服务器上解密。",
        ),
        "ja": (
            "WeChat・SMS・通話履歴を書き出す",
            "WeChat の会話、テキストメッセージ、通話記録を CSV・JSON・テキストとして取り出します。読み取りも復号もブラウザ内で完結し、どこにもアップロードしません。",
        ),
    },
    "identity": {
        "en": (
            "Change what your phone says it is",
            "Edit an Android phone's model, brand, manufacturer, Android ID, serial number, Bluetooth name and carrier. Every change is backed up first, and a permanent warning explains what can break.",
        ),
        "zh-CN": (
            "修改手机自称的机型与身份",
            "改一部安卓手机自称是什么：机型、品牌、厂商、Android ID、序列号、蓝牙名称和运营商。每次修改都会先备份，顶部常驻警告说明可能出什么问题。",
        ),
        "ja": (
            "端末のモデルと ID を書き換える",
            "Android の端末が名乗っているもの、つまりモデル、メーカー、Android ID、シリアル番号、Bluetooth 名称、通信事業者を編集します。変更前に必ずバックアップし、上部の注意書きは消せません。",
        ),
    },
    "props": {
        "en": (
            "Read and change Android system properties",
            "Browse every getprop value on an Android phone, search them, edit the ones that can be changed, back up and restore build.prop, and check the SELinux mode — all from your browser over USB.",
        ),
        "zh-CN": (
            "读取并修改安卓系统属性",
            "浏览手机上每一个 getprop 属性，支持搜索，可改的可以改，build.prop 能备份与还原，SELinux 模式也能查看——都在浏览器里通过 USB 完成。",
        ),
        "ja": (
            "Android のシステムプロパティを読んで書き換える",
            "getprop の値をすべて一覧し、検索し、書き換えられるものは編集し、build.prop をバックアップと復元し、SELinux のモードも確認します。すべてブラウザから USB だけで。",
        ),
    },
    "apk": {
        "en": (
            "Analyze an APK without uploading it",
            "Drop an APK to read its package name, version, SDK levels, permissions, components, native libraries, assets, resources and signature. It is parsed in your browser; the file never leaves the machine.",
        ),
        "zh-CN": (
            "不上传也能分析 APK",
            "拖入一个 APK，读出包名、版本、SDK 版本、权限、组件、原生库、assets、资源和签名。解析全在浏览器里完成，文件不会离开这台机器。",
        ),
        "ja": (
            "アップロードせずに APK を解析する",
            "APK を読み込むだけで、パッケージ名、バージョン、SDK レベル、パーミッション、コンポーネント、ネイティブコード、アセット、リソース、署名を確認できます。解析はブラウザ内。ファイルは外に出ません。",
        ),
    },
    "freq": {
        "en": (
            "Watch and lock the CPU, GPU and memory clock",
            "See the live frequency of every core, the GPU, the memory controller and the NPU, pin them to a frequency you choose, draw the curve and export the data. Snapdragon, Exynos and Dimensity devices alike.",
        ),
        "zh-CN": (
            "查看并锁定 CPU、GPU 与内存频率",
            "实时看到每个核心、GPU、内存控制器和 NPU 的频率，把它们锁在你指定的频率上，画出曲线并导出数据。高通、Exynos、联发科的手机都能用。",
        ),
        "ja": (
            "CPU・GPU・メモリのクロックを見て固定する",
            "各コア、GPU、メモリコントローラー、NPU の周波数をリアルタイム表示し、指定した周波数に固定し、曲線を描き、データを書き出します。Snapdragon、Exynos、Dimensity どの端末でも動きます。",
        ),
    },
    "db": {
        "en": (
            "Read an app's database without root",
            "Open an Android app's SQLite databases in your browser, run read-only SQL against a copy, browse the tables and columns, and edit SharedPreferences with a backup taken first. No root, no install.",
        ),
        "zh-CN": (
            "不 root 也能查看应用数据库",
            "在浏览器里打开安卓应用的 SQLite 数据库，对副本执行只读 SQL，浏览表结构与字段，还能编辑 SharedPreferences（改前先备份）。不用 root，不用装东西。",
        ),
        "ja": (
            "root なしでアプリのデータベースを読む",
            "アプリの SQLite データベースをブラウザで開き、写しに対して読み取り専用 SQL を実行し、表と列を一覧し、設定をバックアップしてから編集できます。root もインストールも不要です。",
        ),
    },
    "crash": {
        "en": (
            "Read Android crash logs without installing anything",
            "Collect the crashes on an Android phone from the crash buffer, the dropbox and the tombstones, group them by the cause instead of the timestamp, read the stack traces and export them.",
        ),
        "zh-CN": (
            "不装任何东西也能读安卓崩溃日志",
            "从崩溃缓冲区、dropbox 与 tombstone 收集安卓手机的崩溃，按成因而不是按时间归类，读取堆栈并导出。",
        ),
        "ja": (
            "何もインストールせずに Android のクラッシュログを読む",
            "クラッシュバッファ、dropbox、tombstone からクラッシュを集め、時刻ではなく原因でまとめ、スタックを読んで書き出します。",
        ),
    },
    "net": {
        "en": (
            "Turn off Wi-Fi and mobile data from your computer",
            "Read a phone's addresses, DNS servers, Wi-Fi and Bluetooth, switch the airplane mode, the mobile data and the Wi-Fi, capture packets with tcpdump and inspect the USB link — over USB, from a browser.",
        ),
        "zh-CN": (
            "在电脑上关掉手机的无线与移动数据",
            "读取手机的网络地址、DNS 服务器、无线与蓝牙状态，切换飞行模式、移动数据与无线，用 tcpdump 抓包，并查看 USB 链路——浏览器通过 USB 完成。",
        ),
        "ja": (
            "パソコンから端末の無線とモバイルデータを切り替える",
            "アドレス、DNS サーバー、Wi-Fi、Bluetooth を確認し、飛行モード、モバイルデータ、Wi-Fi を切り替え、tcpdump でパケットを採取して USB 接続を調べます。ブラウザから USB だけで。",
        ),
    },
    "battery": {
        "en": (
            "Check Android battery health and cycle count",
            "Read the battery's charge, temperature, voltage and health, work out how worn the cells are from the design capacity, rank what drained it, simulate a low battery and set a charge limit where the phone supports one.",
        ),
        "zh-CN": (
            "查看安卓电池健康度与循环次数",
            "读取电池的电量、温度、电压与健康状态，用设计容量算出电池有多老，排出耗电排行，模拟低电量，并在手机支持时设置充电上限。",
        ),
        "ja": (
            "Android のバッテリー劣化とサイクル回数を調べる",
            "残量、温度、電圧、健康状態を読み取り、設計容量からセルの劣化を求め、何が消費したかを並べ、低い残量を再現し、端末が対応していれば充電の上限を設定できます。",
        ),
    },
    "sensor": {
        "en": (
            "Mock GPS on Android without installing an app",
            "Set a fake GPS position that every app on the phone believes: pick it on a map, search for a place, paste a map link, walk it along a route, and switch the sensor service into data-injection mode. No mock location app, no root.",
        ),
        "zh-CN": (
            "不装 App 也能模拟安卓 GPS",
            "给手机设一个它深信不疑的假 GPS 位置：可以在地图上点、按地名搜、粘贴地图链接、沿路线移动，还能把传感器服务切到数据注入模式。不用模拟定位 App，不用 root。",
        ),
        "ja": (
            "アプリを入れずに Android の GPS を偽装する",
            "すべてのアプリが信じる偽の GPS 位置を設定します。地図で選ぶ、地名で検索する、地図のリンクを貼り付ける、経路に沿って動かす、センサーサービスを注入モードに切り替える。モック位置のアプリも root も不要です。",
        ),
    },
}

# The index page's summaries: what the tool is for, not what it does.
SUMMARIES = {
    "uninstall": {
        "en": "Take the apps your phone came with off it, without root.",
        "zh-CN": "把手机出厂自带的应用去掉，不用 root。",
        "ja": "root なしで、出荷時のアプリを外す。",
    },
    "export": {
        "en": "Get WeChat chats, SMS and call logs off the phone as a file.",
        "zh-CN": "把微信聊天、短信和通话记录导出成文件。",
        "ja": "チャット・SMS・通話履歴をファイルとして取り出す。",
    },
    "identity": {
        "en": "Make the phone report a different model, brand or Android ID.",
        "zh-CN": "让手机报出不同的机型、品牌或 Android ID。",
        "ja": "モデルやブランド、Android ID を別のものに見せる。",
    },
    "props": {
        "en": "Read every system property, and change the ones that can be changed.",
        "zh-CN": "读出全部系统属性，能改的改掉。",
        "ja": "システムプロパティをすべて読み、変えられるものは変える。",
    },
    "apk": {
        "en": "See what is inside an APK without sending it anywhere.",
        "zh-CN": "看清 APK 里有什么，不用上传。",
        "ja": "APK の中身を、どこにも送らずに確かめる。",
    },
    "freq": {
        "en": "Watch the CPU, GPU and memory clock, and pin them where you want.",
        "zh-CN": "查看 CPU、GPU 与内存的频率，并锁住。",
        "ja": "CPU・GPU・メモリのクロックを見て、固定する。",
    },
    "db": {
        "en": "Open an app's database and run SQL on it, without root.",
        "zh-CN": "不 root 也能打开应用数据库并执行 SQL。",
        "ja": "root なしでアプリのデータベースを開いて SQL を実行する。",
    },
    "crash": {
        "en": "Read the crashes on the phone and group them by cause.",
        "zh-CN": "读出手机上的崩溃，并按成因归类。",
        "ja": "端末のクラッシュを読んで、原因ごとにまとめる。",
    },
    "net": {
        "en": "Switch the radios on the phone from your computer.",
        "zh-CN": "在电脑上切换手机的各个无线电开关。",
        "ja": "パソコンから端末の無線スイッチを切り替える。",
    },
    "battery": {
        "en": "See how worn the battery is, and what drained it.",
        "zh-CN": "看电池有多老，以及谁在耗电。",
        "ja": "バッテリーの劣化と、何が消費したかを見る。",
    },
    "sensor": {
        "en": "Make the phone think it is somewhere else.",
        "zh-CN": "让手机以为自己到了别的地方。",
        "ja": "端末に、別の場所にいると思わせる。",
    },
}

META = re.compile(
    r'metaTitle:\s*(?:"[^"]*",\s*)metaDescription:\s*(?:"[^"]*",)',
    re.S,
)
PENDING_META = re.compile(
    r'metaTitle:\s*"[^"]*",\s*\n\s*metaDescription:\s*(?:\n\s*)?"[^"]*",',
    re.S,
)


def swap_meta(body: str, title: str, description: str) -> str:
    """The title and the description, in one piece."""
    replacement = f'metaTitle: "{title}",\n    metaDescription:\n      "{description}",'
    return META.sub(lambda _: replacement, body, count=1)


def swap_pending_meta(source: str, title: str, description: str) -> str:
    """The title and the description at the top of a pending file."""
    replacement = (
        f'metaTitle: "{title}",\n  metaDescription:\n    "{description}",'
    )
    return PENDING_META.sub(lambda _: replacement, source, count=1)


def swap_summary(source: str, tool_id: str, summary: str, pending: bool) -> str:
    """The summary in the index entry of a tool."""
    if pending:
        pattern = re.compile(
            r'(export const index = \{[^}]*?summary:\s*)"[^"]*"', re.S
        )
    else:
        pattern = re.compile(
            rf'("{re.escape(INDEX_ID.get(tool_id, tool_id))}": \{{[^}}]*?summary:\s*)"[^"]*"',
            re.S,
        )
    return pattern.sub(lambda m: m.group(1) + f'"{summary}"', source, count=1)


def path_for(key: str, locale: str) -> tuple[str, bool]:
    """Where the copy of a tool lives, and whether it is pending."""
    if key in PENDING_TOOLS.values():
        tool = TOOL_BY_BLOCK[key]
        return os.path.join(PENDING, f"{tool}.{locale}.ts"), True
    return CATALOGUE[locale], False


def main() -> None:
    for key, copy in COPY.items():
        for locale, (title, description) in copy.items():
            path, pending = path_for(key, locale)
            source = open(path, encoding="utf-8").read()
            if pending:
                updated = swap_pending_meta(source, title, description)
            else:
                start = source.find(f"\n  {key}: {{")
                if start == -1:
                    print(f"  skip {key}/{locale}: the block is not there")
                    continue
                end = source.find("\n  },", start)
                if end == -1:
                    print(f"  skip {key}/{locale}: the block has no end")
                    continue
                block = source[start:end]
                updated = (
                    source[:start] + swap_meta(block, title, description) + source[end:]
                )
            if updated == source:
                print(f"  skip {key}/{locale}: no change")
                continue
            open(path, "w", encoding="utf-8").write(updated)
            print(f"  {key}/{locale}")

    for key, copy in SUMMARIES.items():
        for locale, summary in copy.items():
            path, pending = path_for(key, locale)
            source = open(path, encoding="utf-8").read()
            updated = swap_summary(source, key, summary, pending)
            if updated == source:
                print(f"  skip the summary of {key}/{locale}")
                continue
            open(path, "w", encoding="utf-8").write(updated)
            print(f"  the summary of {key}/{locale}")


if __name__ == "__main__":
    main()
