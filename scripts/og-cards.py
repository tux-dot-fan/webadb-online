#!/usr/bin/env python3
"""Generate the tools section's social cards.

Each tool page has its own card, in every language, so a link to the
frequency lab does not look like a link to the landing page when it
is shared.

The cards match the site's own `og-image.png`: the same dark gradient,
the same accent blue, the same type. The only difference is what is
written on them.

The images are **committed**, not built: the build stays a pure
Next.js export and the cards do not need a Python runtime on the
machine that deploys it. Re-run this script when the tool names or
their summaries change:

    python3 scripts/og-cards.py

It reads the message catalogue straight out of the TypeScript source,
so it cannot fall out of step with the pages by accident.

Needs: Pillow. The colour emoji come from Noto Color Emoji, which
Pillow renders at 109px (the bitmap size) and then scales down.
"""

import os
import re
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MESSAGES = os.path.join(ROOT, "lib", "tools", "messages")
OUT = os.path.join(ROOT, "public", "og")

# The card.
WIDTH, HEIGHT = 1200, 630

# The brand's dark gradient, sampled from public/og-image.png.
TOP = (11, 15, 23)
BOTTOM = (19, 26, 44)

INK = (240, 245, 252)          # the big text
MUTED = (143, 163, 196)        # the tagline
ACCENT = (88, 196, 253)        # the accent blue
GLOW = (30, 96, 160)           # the halo behind the mark

LATIN_BLACK = "/usr/share/fonts/truetype/lato/Lato-Black.ttf"
LATIN = "/usr/share/fonts/truetype/lato/Lato-Regular.ttf"
CJK_BLACK = "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc"
CJK = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
EMOJI = "/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf"

# The mark for each tool. The APK analyzer and the frequency lab use
# the ones the tools were first described with; the rest are picked to
# say what the tool does at a glance.
MARKS = {
    "uninstall-preinstalled-apps": "\U0001F5D1",
    "export-messages": "\U0001F4AC",
    "identity-editor": "\U0001F3F7",
    "property-lab": "\U0001F6E0\uFE0F",
    "apk-analyzer": "\U0001F573",
    "frequency-lab": "\U0001F4C8",
    "database-viewer": "\U0001F5C3\uFE0F",
    "crash-collector": "\U0001F6A8",
    "network-tools": "\U0001F4E1",
    "battery-doctor": "\U0001F50B",
    "sensor-simulator": "\U0001F3AE",
    "screen-mirror": "\U0001F4FA",
    "game-mirror": "\U0001F3AE",
    "phone-control": "\U0001F5B1\uFE0F",
}


def has_cjk(text: str) -> bool:
    return any(
        "㐀" <= ch <= "鿿"
        or "぀" <= ch <= "ヿ"
        or "＀" <= ch <= "￯"
        or "가" <= ch <= "힯"
        or "ᄀ" <= ch <= "ᇿ"
        or "Ѐ" <= ch <= "ӿ"
        for ch in text
    )


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def text_font(text: str, size: int, bold: bool) -> ImageFont.FreeTypeFont:
    if has_cjk(text):
        return font(CJK_BLACK if bold else CJK, size)
    return font(LATIN_BLACK if bold else LATIN, size)


def background() -> Image.Image:
    """The gradient, with a soft halo behind where the mark goes."""
    image = Image.new("RGB", (WIDTH, HEIGHT), TOP)
    draw = ImageDraw.Draw(image)
    for y in range(HEIGHT):
        t = y / (HEIGHT - 1)
        draw.line(
            [(0, y), (WIDTH, y)],
            fill=tuple(round(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3)),
        )

    halo = Image.new("L", (WIDTH, HEIGHT), 0)
    halo_draw = ImageDraw.Draw(halo)
    halo_draw.ellipse((-220, -260, 700, 620), fill=120)
    halo = halo.filter(__import__("PIL.ImageFilter", fromlist=["ImageFilter"]).GaussianBlur(150))
    image = Image.composite(
        Image.new("RGB", (WIDTH, HEIGHT), GLOW), image, halo
    )
    return image


def draw_mark(image: Image.Image, mark: str) -> None:
    """The emoji, at the size Noto Color Emoji renders best."""
    draw = ImageDraw.Draw(image)
    glyph = Image.new("RGBA", (109, 109), (0, 0, 0, 0))
    glyph_draw = ImageDraw.Draw(glyph)
    try:
        glyph_draw.text((0, 0), mark, font=font(EMOJI, 109), embedded_color=True)
    except Exception:
        # A monochrome fallback for a font without the glyph.
        glyph_draw.text((0, 0), mark, font=font(EMOJI, 109), fill=(255, 255, 255, 255))

    box = glyph.getbbox()
    if box:
        glyph = glyph.crop(box)
    size = 230
    glyph = glyph.resize((size, int(glyph.height * size / glyph.width)), Image.Resampling.LANCZOS)
    # Aligned with the text block (the title at 168, the tagline
    # ending around 344), not with the middle of the card.
    image.paste(glyph, (92, 256 - glyph.height // 2), glyph)


def fit(text: str, path: str, start: int, width: int, bold: bool) -> ImageFont.FreeTypeFont:
    """The biggest size at which the text still fits the width."""
    size = start
    while size > 20:
        candidate = text_font(text, size, bold)
        if candidate.getlength(text) <= width:
            return candidate
        size -= 2
    return text_font(text, size, bold)


# The punctuation that must not start a line.
NO_LINE_START = "、。，．！？：；）】』」》〉”’%,.:;!?)]}>"
NO_LINE_END = "（【『「《〈“‘([{<"


def tokenize(text: str) -> list[str]:
    """Split into pieces that may each end a line.

    A Latin word stays whole. A CJK character is its own piece,
    because there are no spaces to break on and a line that runs off
    the edge of the card is worse than a loose line break.
    """
    tokens: list[str] = []
    word = ""
    for ch in text:
        if has_cjk(ch) or ch in "，。！？：；、）】』」》〉“”‘’":
            if word:
                tokens.append(word)
                word = ""
            tokens.append(ch)
        elif ch == " ":
            if word:
                tokens.append(word)
                word = ""
            tokens.append(" ")
        else:
            word += ch
    if word:
        tokens.append(word)
    return tokens


def wrap(text: str, face: ImageFont.FreeTypeFont, width: int) -> list[str]:
    lines: list[str] = []
    line = ""
    for token in tokenize(text):
        candidate = line + token
        if line and face.getlength(candidate.strip()) > width:
            # Do not leave an opening bracket at the end of the line,
            # and do not start the next one with a closing bracket.
            if token and token[0] in NO_LINE_START and line:
                candidate = line + token
                lines.append(candidate)
                line = ""
                continue
            if line and line[-1] in NO_LINE_END:
                lines.append(line[:-1])
                line = line[-1] + token
                continue
            lines.append(line)
            line = token.lstrip() if token.strip() else ""
        else:
            line = candidate
    if line.strip():
        lines.append(line)
    return lines


def card(name: str, summary: str, mark: str, path: str) -> None:
    image = background()
    draw_mark(image, mark)
    draw = ImageDraw.Draw(image)

    left = 380
    limit = WIDTH - left - 80

    title_face = fit(name, LATIN_BLACK, 74, limit, True)
    draw.text((left, 168), name, font=title_face, fill=INK)

    body_face = text_font(summary, 27, False)
    lines = wrap(summary, body_face, limit)[:3]
    y = 268
    for line in lines:
        draw.text((left, y), line, font=body_face, fill=MUTED)
        y += 38

    foot_face = text_font("webadb.online · WebADB Tools", 23, False)
    draw.text((left, HEIGHT - 92), "webadb.online · WebADB Tools", font=foot_face, fill=ACCENT)

    # JPEG, not PNG: a smooth gradient over a dark field costs about
    # a hundred kilobytes as a PNG and fifty as a JPEG, and the JPEG
    # has no banding where the PNG needs a palette to shrink.
    image.save(path, "JPEG", quality=92, optimize=True, progressive=True)


def read_catalogue(locale: str) -> tuple[dict, dict]:
    """Pull the tool names and the summaries out of the message file.

    The file is TypeScript, but the two things this script needs are
    plain strings, so a regular expression is enough — and it means
    the script does not need a TypeScript runtime.
    """
    path = os.path.join(MESSAGES, f"{locale}.ts")
    source = open(path, encoding="utf-8").read()

    names: dict[str, str] = {}
    summaries: dict[str, str] = {}
    block = re.search(r'"?tools"?: \{(.*?)\n    \},\n', source, re.S)
    if not block:
        raise SystemExit(f"{path}: no tools block")
    text = block.group(1)
    for entry in re.finditer(
        r'"([a-z0-9-]+)": \{\s*"?name"?:\s*"((?:[^"\\]|\\.)*)",\s*"?summary"?:\s*'
        r'"((?:[^"\\]|\\.)*)",\s*"?short"?:',
        text,
        re.S,
    ):
        tool_id, name, summary = entry.groups()
        names[tool_id] = name.replace('\\"', '"')
        summaries[tool_id] = " ".join(summary.replace('\\"', '"').split())
    return names, summaries


def main() -> int:
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for locale in ("en", "zh-CN", "ja", "ko", "ru", "es", "pt-BR", "de"):
        names, summaries = read_catalogue(locale)
        for tool_id, mark in MARKS.items():
            name = names.get(tool_id)
            summary = summaries.get(tool_id)
            if not name or not summary:
                print(f"  skip {locale}/{tool_id}: not in the catalogue", file=sys.stderr)
                continue
            path = os.path.join(OUT, f"{tool_id}-{locale}.jpg")
            card(name, summary, mark, path)
            size = os.path.getsize(path)
            total += size
            print(f"  {locale:6} {tool_id:30} {size // 1024:>4} KB")
    print(f"{total // 1024} KB in total")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
