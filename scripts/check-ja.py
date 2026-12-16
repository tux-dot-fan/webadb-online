#!/usr/bin/env python3
"""Check a Japanese message file before it is merged.

Two kinds of damage are caught:

- **Chinese characters.** The Chinese and Japanese kanji share most of
  their shapes, so the guard uses the simplified forms that only ever
  appear in Chinese. This checker also looks for whole Chinese words
  that slipped through, such as 电池 or 读取.
- **Broken words.** A stray Latin word in the middle of a Japanese
  sentence, or a replacement character.

Usage:
    python3 scripts/check-ja.py lib/tools/messages/pending/battery-doctor.ja.ts
"""

import re
import sys

# The simplified forms that only ever appear in Chinese.
SIMPLIFIED = "从时开简讯录库这个们说让对没样么为义习产个国过发风开关见东车马鸟长门问间"

# Chinese words that share their shape with Japanese ones, or that are
# simply Chinese. None of them belong in the Japanese file.
CHINESE_WORDS = [
    # Chinese words whose characters the Japanese does not use in that
    # shape. A single shared kanji is not a signal: 判断 and 見 are
    # Japanese words too.
    "电池", "读取", "设置", "文件", "电脑", "终端", "网络", "链接",
    "打开", "关闭", "选择", "默认", "数据", "存储", "访问", "需要",
    "传输", "这个", "所以", "但是", "而且", "一下", "什么", "没有",
    "可以", "我们", "他们", "无线", "影响", "假的", "低电", "电量",
    "并非", "不是", "万能", "覆盖", "成本", "进程", "内存", "不足",
    "错误", "同样", "依然", "杀死", "电源供", "假的低", "限制是平",
    "厂", "制造", "覆盖了", "成本", "费用", "供给", "余额",
]

LATIN_WORD = re.compile(r"[A-Za-z]{2,}")


def check(path: str) -> int:
    source = open(path, encoding="utf-8").read()
    problems = 0

    # The strings, with their line numbers.
    for number, line in enumerate(source.split("\n"), 1):
        stripped = line.strip()
        if not stripped.startswith(('"', "'")):
            continue
        text = stripped.strip(",").strip("\"'")

        bad = sorted({c for c in text if c in SIMPLIFIED})
        if bad:
            problems += 1
            print(f"  line {number}: Chinese characters {''.join(bad)}")
            print(f"    {text[:90]}")
            continue

        found = [w for w in CHINESE_WORDS if w in text]
        if found:
            problems += 1
            print(f"  line {number}: Chinese word(s) {', '.join(found)}")
            print(f"    {text[:90]}")
            continue

        if "�" in text:
            problems += 1
            print(f"  line {number}: a replacement character")
            print(f"    {text[:90]}")
            continue

        words = LATIN_WORD.findall(text)
        if words:
            print(f"  line {number}: Latin word(s) {', '.join(words)}")
            print(f"    {text[:90]}")

    print(f"{path}: {problems} problem(s)")
    return problems


if __name__ == "__main__":
    total = 0
    for path in sys.argv[1:]:
        total += check(path)
    sys.exit(1 if total else 0)
