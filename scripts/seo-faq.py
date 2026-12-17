#!/usr/bin/env python3
"""Ask the questions people actually type.

A question like "Where do the crashes come from?" is a question for a
reader who is already on the page. A question like "Where do I find
Android crash logs on my phone?" is a question somebody types into a
search box — and the search box is where these pages have to win.

So every question is rewritten in the words the search would use, with
the qualifier that makes the page worth clicking: without root,
without installing anything, on my own phone.

The answers do not change.

Usage:
    python3 scripts/seo-faq.py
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

CATALOGUE = {
    "en": os.path.join(MESSAGES, "en.ts"),
    "zh-CN": os.path.join(MESSAGES, "zh-CN.ts"),
    "ja": os.path.join(MESSAGES, "ja.ts"),
}

QUESTIONS = {
    "uninstall": {
        "en": [
            "Can I uninstall preinstalled apps without root?",
            "Will removing a system app break my phone?",
            "Can I undo an uninstall and put the app back?",
            "Does uninstalling bloatware free up storage space?",
            "Will a system update bring the deleted apps back?",
            "Is it safe to uninstall my phone's own app store?",
            "Does the tool upload the list of my apps anywhere?",
            "Do I need a USB cable, or does it work over Wi-Fi?",
        ],
        "zh-CN": [
            "不 root 能卸载预装应用吗？",
            "删掉系统应用会让手机坏掉吗？",
            "卸载之后能装回去吗？",
            "卸载预装应用能释放存储空间吗？",
            "系统更新会把删掉的应用装回来吗？",
            "卸载手机自带的应用商店安全吗？",
            "我的应用列表会被上传吗？",
            "必须用数据线吗，还是可以走 Wi-Fi？",
        ],
        "ja": [
            "root なしでプリインストールアプリを削除できますか?",
            "システムアプリを消しても端末は壊れませんか?",
            "削除したアプリを戻すことはできますか?",
            "プリインストールアプリを消すとストレージは空きますか?",
            "システムアップデートで削除したアプリは戻ってきますか?",
            "端末同梱のアプリストアを削除しても大丈夫ですか?",
            "アプリのリストはどこかに送信されますか?",
            "USB ケーブルは必要ですか、Wi-Fi でも動きますか?",
        ],
    },
    "export": {
        "en": [
            "Are the exported messages uploaded to a server?",
            "Why does exporting WeChat need root but SMS does not?",
            "Can I import the exported messages back onto the phone?",
            "Which export format should I choose?",
            "The WeChat database key does not work — what do I do?",
        ],
        "zh-CN": [
            "导出的消息会被上传到服务器吗？",
            "为什么导出微信需要 root，导出短信不需要？",
            "导出的消息能再导回手机吗？",
            "该选哪种导出格式？",
            "微信数据库密钥用不了怎么办？",
        ],
        "ja": [
            "書き出したメッセージはサーバーに送信されますか?",
            "WeChat の書き出しに root が要り、SMS には要らないのはなぜですか?",
            "書き出したメッセージを端末に戻せますか?",
            "どの形式を選ぶべきですか?",
            "WeChat のデータベース鍵が使えません。どうすればいいですか?",
        ],
    },
    "identity": {
        "en": [
            "Can I undo a change to the device identity?",
            "Will changing the Android ID break my Google account?",
            "Why does changing the model need root but the Android ID does not?",
            "Which device property should I change?",
            "Is the backup really written before the change?",
        ],
        "zh-CN": [
            "改了设备身份能撤销吗？",
            "改 Android ID 会弄坏 Google 账号吗？",
            "为什么改机型要 root，改 Android ID 不用？",
            "我该改哪个属性值？",
            "备份真的在改动之前写好了吗？",
        ],
        "ja": [
            "端末の ID を変えたことは元に戻せますか?",
            "Android ID を変えると Google アカウントは壊れませんか?",
            "モデルの変更に root が要り、Android ID には要らないのはなぜですか?",
            "どのプロパティを変更すべきですか?",
            "バックアップは変更より先に本当に書かれるのですか?",
        ],
    },
    "props": {
        "en": [
            "Why does a system property say it is read-only?",
            "How do I know whether a setprop change survives a reboot?",
            "Is it safe to turn SELinux off on Android?",
            "Can editing system properties brick my phone?",
            "What is the difference between the property lab and the identity editor?",
        ],
        "zh-CN": [
            "为什么有的系统属性写着只读？",
            "怎么知道 setprop 的改动能不能撑过重启？",
            "在安卓上关掉 SELinux 安全吗？",
            "改系统属性能把手机变砖吗？",
            "属性实验室和身份编辑器有什么区别？",
        ],
        "ja": [
            "なぜシステムプロパティが読み取り専用と表示されるのですか?",
            "setprop での変更が再起動後に残るかどうかはどう分かりますか?",
            "Android で SELinux を切って大丈夫ですか?",
            "システムプロパティの編集で端末が起動しなくなることはありますか?",
            "プロパティラボと ID エディタは何が違うのですか?",
        ],
    },
    "apk": {
        "en": [
            "Is my APK uploaded anywhere when I analyze it?",
            "What does a dangerous permission mean in an APK?",
            "How do I check whether an APK is safe before installing it?",
            "Why does the app name show as a reference?",
        ],
        "zh-CN": [
            "分析 APK 时文件会被上传吗？",
            "APK 里的危险权限是什么意思？",
            "安装之前我怎么判断一个 APK 安不安全？",
            "为什么应用名显示成一个引用？",
        ],
        "ja": [
            "APK を解析するとき、ファイルはどこかにアップロードされますか?",
            "APK の危険なパーミッションとは何ですか?",
            "インストールする前に、APK が安全かどうかを見極めるには?",
            "アプリ名が参照として表示されるのはなぜですか?",
        ],
    },
    "freq": {
        "en": [
            "Why does the CPU show in kHz and the GPU in Hz?",
            "What is a CPU cluster on Android?",
            "Will locking the CPU frequency damage the phone?",
            "Why does my 8-core phone show only three CPUs?",
            "Can I undo a frequency lock?",
        ],
        "zh-CN": [
            "为什么 CPU 显示 kHz 而 GPU 显示 Hz？",
            "安卓的 CPU 簇（核心分组）是什么？",
            "锁 CPU 频率会把手机搞坏吗？",
            "我的手机八个核心，怎么只显示三个 CPU？",
            "锁频能撤销吗？",
        ],
        "ja": [
            "なぜ CPU は kHz、GPU は Hz ですか?",
            "Android の CPU クラスタとは何ですか?",
            "CPU の周波数を固定すると端末が壊れますか?",
            "8コアの端末なのに CPU が3つしか表示されないのはなぜですか?",
            "固定した周波数は元に戻せますか?",
        ],
    },
    "db": {
        "en": [
            "Can I read an app's database without root?",
            "Can the SQL I run change my data?",
            "Where does the SharedPreferences backup go?",
            "Is the app's database uploaded anywhere?",
        ],
        "zh-CN": [
            "不 root 能读取应用数据库吗？",
            "我执行的 SQL 会改动我的数据吗？",
            "SharedPreferences 的备份放在哪里？",
            "应用数据库会被上传吗？",
        ],
        "ja": [
            "root なしでアプリのデータベースを読めますか?",
            "実行した SQL でデータが書き換わりますか?",
            "SharedPreferences のバックアップはどこに用意されますか?",
            "アプリのデータベースはどこかにアップロードされますか?",
        ],
    },
    "crash": {
        "en": [
            "Where do I find Android crash logs on my phone?",
            "How does the tool decide two crashes are the same?",
            "Does reading the crashes change anything on the phone?",
            "Why are the tombstones missing?",
        ],
        "zh-CN": [
            "安卓的崩溃日志在哪里？",
            "它怎么判断两个崩溃是同一个？",
            "读崩溃日志会改手机上的东西吗？",
            "为什么没有 tombstone？",
        ],
        "ja": [
            "Android のクラッシュログは端末のどこにありますか?",
            "同じクラッシュかどうかはどう判断しますか?",
            "クラッシュを読むことで端末の何かは変わりますか?",
            "なぜ tombstone がないのですか?",
        ],
    },
    "net": {
        "en": [
            "Can this tool make my phone send a request?",
            "Why is there no tcpdump button on my phone?",
            "Does turning mobile data off stop the Wi-Fi uploads too?",
            "Can I change the phone's IP address from my computer?",
        ],
        "zh-CN": [
            "这个工具能让手机发请求吗？",
            "我的手机上为什么没有 tcpdump 按钮？",
            "关掉移动数据能同时挡住 Wi-Fi 上的上传吗？",
            "我能在电脑上改手机的 IP 地址吗？",
        ],
        "ja": [
            "このツールは端末にリクエストを送らせますか?",
            "なぜ自分の端末には tcpdump のボタンがないのですか?",
            "モバイルデータを切ると Wi-Fi のアップロードも止まりますか?",
            "パソコンから端末の IP アドレスを変えられますか?",
        ],
    },
    "battery": {
        "en": [
            "Does faking a low battery hurt the real battery?",
            "Why are the battery cycle count and the wear empty?",
            "Can I stop the phone charging at 80%?",
            "Is the battery drain ranking exact?",
        ],
        "zh-CN": [
            "模拟低电量会伤到真电池吗？",
            "为什么电池循环次数和损耗是空的？",
            "能让手机充到 80% 就停吗？",
            "耗电排行准吗？",
        ],
        "ja": [
            "低い残量を再現すると実際のバッテリーを傷めますか?",
            "なぜバッテリーのサイクル回数と劣化の値が空なのですか?",
            "端末を 80% で充電を止められますか?",
            "バッテリー消費の一覧は正確ですか?",
        ],
    },
    "sensor": {
        "en": [
            "Will my other apps see the fake GPS position?",
            "Can I simulate a shake?",
            "Why does mock GPS need Android 12?",
            "Does the tool know where the phone really is?",
        ],
        "zh-CN": [
            "别的应用会看到这个假 GPS 位置吗？",
            "能模拟摇一摇吗？",
            "为什么模拟 GPS 需要 Android 12？",
            "这个工具知道手机真正的位置吗？",
        ],
        "ja": [
            "他のアプリにも偽の GPS 位置が見えますか?",
            "シェイクを再現できますか?",
            "なぜ GPS の偽装には Android 12 が必要ですか?",
            "このツールは端末の本当の場所を知っていますか?",
        ],
    },
}

FAQ_ITEMS = re.compile(r"(items:\s*\[)(.*?)(\n\s*\],)", re.S)
QUESTION = re.compile(r'(q:\s*)"(?:[^"\\]|\\.)*"')


def block_region(source: str, marker: str) -> tuple[int, int]:
    """Where a tool's block is, so that no other tool's list is touched."""
    start = source.find(marker)
    if start == -1:
        return -1, -1
    index = source.index("{", start)
    depth = 0
    end = index
    while end < len(source):
        if source[end] == "{":
            depth += 1
        elif source[end] == "}":
            depth -= 1
            if depth == 0:
                break
        end += 1
    return start, end


def faq_region(source: str, marker: str) -> tuple[int, int]:
    """Where the FAQ of a tool is, so that no other list is touched."""
    start, end = block_region(source, marker)
    if start == -1:
        return -1, -1
    faq = source.find("faq: {", start)
    if faq == -1 or faq > end:
        return -1, -1
    index = source.index("{", faq)
    depth = 0
    stop = index
    while stop < len(source):
        if source[stop] == "{":
            depth += 1
        elif source[stop] == "}":
            depth -= 1
            if depth == 0:
                break
        stop += 1
    return faq, stop


def path_for(block: str, locale: str) -> tuple[str, str]:
    """Where the copy of a tool lives, and the marker of its block.

    A pending file holds one tool, so the block is the export at the
    top. The catalogue holds all of them, so the block is named.
    """
    if block in TOOL_BY_BLOCK:
        return (
            os.path.join(PENDING, f"{TOOL_BY_BLOCK[block]}.{locale}.ts"),
            "\nexport const ",
        )
    return CATALOGUE[locale], f"\n  {block}: {{"


def swap_questions(source: str, marker: str, questions: list[str]) -> tuple[str, int]:
    """The questions of one FAQ, in order."""
    start, end = faq_region(source, marker)
    if start == -1:
        return source, 0
    done = 0

    def replace(match: re.Match) -> str:
        nonlocal done
        body = match.group(2)
        found = list(QUESTION.finditer(body))
        if not found:
            return match.group(0)
        out = []
        last = 0
        for index, item in enumerate(found):
            out.append(body[last : item.start()])
            if index < len(questions):
                out.append(f'{item.group(1)}"{questions[index]}"')
                done += 1
            else:
                out.append(item.group(0))
            last = item.end()
        out.append(body[last:])
        return match.group(1) + "".join(out) + match.group(3)

    faq = FAQ_ITEMS.sub(replace, source[start:end], count=1)
    return source[:start] + faq + source[end:], done


def main() -> None:
    for block, copy in QUESTIONS.items():
        for locale, questions in copy.items():
            path, marker = path_for(block, locale)
            source = open(path, encoding="utf-8").read()
            updated, done = swap_questions(source, marker, questions)
            if done != len(questions):
                print(f"  {block}/{locale}: only {done} of {len(questions)} replaced")
            if updated == source:
                print(f"  {block}/{locale}: no change")
                continue
            open(path, "w", encoding="utf-8").write(updated)
            print(f"  {block}/{locale}: {done} questions")


if __name__ == "__main__":
    main()
