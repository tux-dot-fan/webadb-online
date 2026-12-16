#!/usr/bin/env python3
"""Merge the pending message blocks into the three locale catalogues.

Five tools were built at once, and five agents editing the same three
files would have lost each other's work. So each one writes its block
into `lib/tools/messages/pending/<tool-id>.<locale>.ts`, and this
script does the merge, once, at the end.

A pending file holds two things:

    export const crashCollectorEn: CrashMessages = { ... };
    export const index = { name, summary, short };

The block goes into the catalogue's message object; the index entry
goes into `index.tools`, where the navigation and the tools index read
it from.

A locale with no pending file falls back to the English block, with a
marker in the catalogue. That is what happens when a tool ships in
English and Chinese while its Japanese text is still being written.

Usage:
    python3 scripts/merge-pending-messages.py            # everything
    python3 scripts/merge-pending-messages.py --tool db   # one tool
"""

import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PENDING = os.path.join(ROOT, "lib/tools/messages/pending")

LOCALES = {
    "en": os.path.join(ROOT, "lib/tools/messages/en.ts"),
    "zh-CN": os.path.join(ROOT, "lib/tools/messages/zh-CN.ts"),
    "ja": os.path.join(ROOT, "lib/tools/messages/ja.ts"),
}


def balanced_object(text: str, start: int) -> str:
    """The object literal that starts at `start`, braces balanced."""
    depth = 0
    in_string = False
    escape = False
    for i in range(start, len(text)):
        ch = text[i]
        if in_string:
            if escape:
                escape = False
            elif ch == "\\":
                escape = True
            elif ch == '"':
                in_string = False
            continue
        if ch == '"':
            in_string = True
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[start : i + 1]
    raise ValueError("the pending file has no balanced object literal")


def pending_files():
    """Every pending file, as (tool id, locale, path)."""
    found = []
    for name in sorted(os.listdir(PENDING)):
        if not name.endswith(".ts"):
            continue
        stem = name[:-3]
        tool_id, _, locale = stem.rpartition(".")
        found.append((tool_id, locale, os.path.join(PENDING, name)))
    return found


def block_key(source: str) -> str:
    """The key the message block has in the catalogue.

    The type says `CrashMessages`, and the key is `crash`.
    """
    match = re.search(r"import type \{ (\w+) \} from", source)
    if not match:
        raise ValueError("the pending file does not import its message type")
    return re.sub(r"Messages$", "", match.group(1)).lower()


def const_name(source: str) -> str:
    """The name of the exported message block."""
    match = re.search(r"export const (\w+):", source)
    if not match:
        raise ValueError("the pending file exports no message block")
    return match.group(1)


def strip_fallback(catalog: str, key: str, tool_id: str) -> str:
    """Remove the English fallback, so a real translation can take its place.

    The fallback is a one-line block, an import, and a marker above it.
    """
    lines = catalog.split("\n")
    out: list[str] = []
    in_marker = False
    for line in lines:
        stripped = line.strip()
        if stripped.startswith("// TODO(i18n):"):
            in_marker = True
            continue
        if in_marker and stripped.startswith("//"):
            continue
        in_marker = False
        if re.match(rf"^{re.escape(key)}: \w+,$", stripped):
            continue
        if f'from "./pending/{tool_id}.en";' in stripped:
            continue
        out.append(line)
    return "\n".join(out)


def indent_literal(literal: str) -> str:
    """The block's contents are two spaces deeper than its key."""
    lines = literal.split("\n")
    return lines[0] + "".join(
        "\n" + ("  " + line if line.strip() else line) for line in lines[1:]
    )


def block_end(lines: list[str], start: int) -> int:
    """The line the block that starts at `start` ends on.

    The braces are counted, but the ones inside a string are not:
    the placeholders in the copy are `{name}`, and they are text.
    """
    depth = 0
    in_string = False
    escape = False
    for index in range(start, len(lines)):
        for character in lines[index]:
            if in_string:
                if escape:
                    escape = False
                elif character == "\\":
                    escape = True
                elif character == '"':
                    in_string = False
                continue
            if character == '"':
                in_string = True
            elif character == "{":
                depth += 1
            elif character == "}":
                depth -= 1
                if depth == 0:
                    return index
    return len(lines) - 1


def replace_block(catalog: str, key: str, literal: str) -> str:
    """Put the message block in the catalogue, replacing what was there.

    The blocks are two-space indented and their contents are deeper,
    so the end of a block is the next line that is exactly "  },".
    """
    lines = catalog.split("\n")
    out: list[str] = []
    index = 0
    total = len(lines)
    while index < total:
        line = lines[index]
        if line == f"  {key}: {{":
            end = block_end(lines, index)
            out.append(f"  {key}: {indent_literal(literal)},")
            index = end + 1
            continue
        out.append(line)
        index += 1
    return "\n".join(out)


def add_block(catalog: str, key: str, literal: str) -> str:
    """The message block, just before `common`, which is always last."""
    if f"\n  {key}: {{" in catalog:
        return replace_block(catalog, key, literal)
    anchor = catalog.index("\n  common: {")
    return (
        catalog[:anchor]
        + f"\n  {key}: {indent_literal(literal)},"
        + catalog[anchor:]
    )


def replace_index(catalog: str, tool_id: str, entry: str) -> str:
    """The index entry of a tool, replacing the one that was there."""
    lines = catalog.split("\n")
    out: list[str] = []
    index = 0
    total = len(lines)
    while index < total:
        line = lines[index]
        if line.strip() == f'"{tool_id}": {{':
            end = index + 1
            while end < total and lines[end].strip() not in ("},", "}"):
                end += 1
            out.append(f'      "{tool_id}": {entry},')
            index = end + 1
            continue
        out.append(line)
        index += 1
    return "\n".join(out)


def add_index(catalog: str, tool_id: str, entry: str) -> str:
    """The name, the summary and the short label of a tool."""
    if f'"{tool_id}": {{' in catalog:
        return replace_index(catalog, tool_id, entry)
    anchor = catalog.index("\n    navHeading:")
    # `index.tools` ends immediately above `navHeading`.
    at = catalog.rindex("\n    },", 0, anchor) + 1
    text = (
        f'\n    "{tool_id}": {entry},'
        "\n"
    )
    return catalog[:at] + text + catalog[at:]


def merge(tool_id: str, locale: str, path: str, fallback: bool) -> None:
    source = open(path, encoding="utf-8").read()
    key = block_key(source)
    literal = balanced_object(source, source.index("= {") + 2)

    index_match = re.search(r"export const index = (\{.*?\});", source, re.S)
    if not index_match:
        raise ValueError(f"{path} exports no index entry")
    entry = index_match.group(1)

    catalog_path = LOCALES[locale]
    catalog = open(catalog_path, encoding="utf-8").read()

    if fallback:
        # The Japanese is not written yet: the block is the English
        # one, with a marker, and the guard skips it.
        name = const_name(source)
        marker = (
            "\n// TODO(i18n): the Japanese text for this tool is not written\n"
            "// yet, so its Japanese page shows the English copy. The\n"
            "// translation guard skips it for the same reason.\n"
        )
        if f"\n  {key}: {name}," not in catalog:
            last_import = None
            for match in re.finditer(r"^import .*?;$", catalog, re.M):
                last_import = match
            at = last_import.end() if last_import else 0
            catalog = (
                catalog[:at]
                + "\n"
                + marker.strip()
                + f'\nimport {{ {name} }} from "./pending/{tool_id}.en";'
                + catalog[at:]
            )
            catalog = add_block(catalog, key, name)
        catalog = add_index(catalog, tool_id, entry)
        open(catalog_path, "w", encoding="utf-8").write(catalog)
        print(f"  pending {tool_id}/{locale}")
        return

    catalog = strip_fallback(catalog, key, tool_id)
    catalog = add_block(catalog, key, literal)
    catalog = add_index(catalog, tool_id, entry)
    open(catalog_path, "w", encoding="utf-8").write(catalog)
    print(f"  merged {tool_id}/{locale}")


PENDING_MODULE = "lib/tools/messages/pending.ts"


def write_pending_module(blocks: set) -> None:
    """The list of blocks whose Japanese is still the English copy.

    The translation guard reads it, so the list never has to be kept
    in step by hand.
    """
    lines = [
        "/**",
        " * The message blocks whose Japanese is not written yet.",
        " *",
        " * Their Japanese page shows the English copy, with a marker in",
        " * `ja.ts`. The translation guard skips them.",
        " *",
        " * This file is written by `scripts/merge-pending-messages.py`.",
        " */",
        "export const PENDING_TRANSLATION: string[] = [",
    ]
    for block in sorted(blocks):
        lines.append(f'  "{block}",')
    lines.append("];")
    lines.append("")
    open(os.path.join(ROOT, PENDING_MODULE), "w", encoding="utf-8").write("\n".join(lines))


def main() -> None:
    wanted = None
    if len(sys.argv) > 2 and sys.argv[1] == "--tool":
        wanted = sys.argv[2]

    files = pending_files()
    tools = sorted({tool_id for tool_id, _, _ in files})
    if wanted:
        tools = [wanted]

    pending_blocks: set = set()
    for tool_id in tools:
        by_locale = {
            locale: path for t, locale, path in files if t == tool_id
        }
        for locale in LOCALES:
            path = by_locale.get(locale)
            if path:
                merge(tool_id, locale, path, fallback=False)
                continue
            english = by_locale.get("en")
            if english:
                merge(tool_id, locale, english, fallback=True)
                pending_blocks.add(block_key(open(english, encoding="utf-8").read()))
            else:
                print(f"  skip {tool_id}/{locale}: no pending file")
    write_pending_module(pending_blocks)
    if pending_blocks:
        print("  the Japanese is still English for:", ", ".join(sorted(pending_blocks)))


if __name__ == "__main__":
    main()
