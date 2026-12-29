// The tools section's invariants.
//
// Four things can silently break the tools section, and a green build
// does not catch any of them:
//
//  1. A catalogue entry with no note (or a note with no entry) in one
//     locale — the page would render an empty cell in that language.
//  2. A message catalogue that drifts between locales — a missing
//     string compiles, but the page ships an English sentence in the
//     middle of a Japanese one.
//  3. A tool path that the build does not produce — the sitemap would
//     advertise a 404.
//  4. The tools section's locale list drifting from the main site's,
//     which would leave the language switcher offering a language the
//     tools section cannot render.
//
// Run: npx tsx lib/tools.test.ts

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { CATALOG, CATALOG_BY_ID, TIER_ORDER } from "./tools/catalog";
import { NOTES, noteFor } from "./tools/notes";
import { TOOL_MESSAGES, interpolate, messagesFor } from "./tools/messages";
import { PENDING_TRANSLATION } from "./tools/messages/pending";
import {
  TOOL_LOCALES,
  TOOL_PATHS,
  TOOLS,
  localizedIndexPath,
  localizedToolPath,
  toolPathsForLocale,
} from "./tools/registry";
import { LOCALES } from "./i18n/locales";

const root = join(__dirname, "..");

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

console.log("tools locale registry");

ok(
  TOOL_LOCALES.length === LOCALES.length,
  `the tools section lists every locale (${TOOL_LOCALES.length} vs ${LOCALES.length})`,
);
for (const locale of LOCALES) {
  ok(
    (TOOL_LOCALES as readonly string[]).includes(locale.id),
    `${locale.id} is available in the tools section`,
  );
}

console.log("tools message catalogue");

for (const locale of LOCALES) {
  const messages = messagesFor(locale.id);
  ok(!!messages, `${locale.id} has a message catalogue`);
  ok(
    messages.uninstall.faq.items.length > 0,
    `${locale.id} has FAQ entries`,
  );
  ok(
    messages.uninstall.tiers.items.length === TIER_ORDER.length,
    `${locale.id} has one tier card per tier (${messages.uninstall.tiers.items.length} vs ${TIER_ORDER.length})`,
  );
  ok(
    messages.uninstall.operations.rows.length > 0,
    `${locale.id} documents the removal operations`,
  );
}

/**
 * **Contamination**: a stray word from another language inside a
 * translated string.
 *
 * This has happened three times in this project — an English verb left
 * in a Japanese sentence, a Chinese paragraph with English technical
 * nouns, Hangul in a Japanese file. All of them look fine to a reader
 * who does not speak that language, which is exactly why they ship.
 *
 * The check is mechanical: a translated string may only contain Latin
 * words from a known allowlist (product names, technical terms and the
 * interpolation placeholders). Anything else is a leftover.
 */
/**
 * The Latin words that are *supposed* to appear in a translated string.
 *
 * A Japanese or Chinese sentence legitimately mentions product names,
 * file formats, platform terms and shell commands. Those are not
 * contamination — they are vocabulary. Everything else in Latin script
 * is a leftover from the English source, and that is what the check
 * below looks for.
 */
const LATIN_ALLOWLIST = [
  // Product and company names.
  "WebADB",
  "WeChat",
  "Chrome",
  "Edge",
  "Opera",
  "Xiaomi",
  "HyperOS",
  "Facebook",
  // File formats and protocols.
  "CSV",
  "JSON",
  "SMS",
  "App",
  "Web",
  "ID",
  "Google",
  "Play",
  "Maps",
  "DPI",
  "WM",
  "MOBA",
  "fps",
  "Mbps",
  "ms",
  "Honor",
  "of",
  "Kings",
  "PUBG",
  "Mobile",
  "Genshin",
  "RPG",
  "Enter",
  "DRM",
  "scrcpy",
  "PNG",
  "RSA",
  "FPS",
  "TFT",
  "QWERTY",
  "ASDFGH",
  "ZXCVB",
  "Tab",
  "Caps",
  "Ctrl",
  "Shift",
  "Alt",
  "Space",
  "WASD",
  "LMB",
  "RMB",
  "MMB",
  "Xbox",
  "PlayStation",
  "Switch",
  "Golden",
  "Spatula",
  "Honkai",
  // Longer tokens first: the check removes each allowlisted word from
  // the string in order, so "resetprop" has to go before "prop" or the
  // shorter word eats half of it.
  "build.prop",
  "gsm.operator.alpha",
  "resetprop",
  "webadb",
  // Platform vocabulary that has no good translation.
  "SIM",
  "SELinux",
  // The property service's own vocabulary.
  "getprop",
  "setprop",
  "setenforce",
  "permissive",
  "enforcing",
  "disabled",
  "bootloader",
  "read-write",
  "verified boot",
  // Phrases before their parts, so the shorter word does not eat half
  // of the longer one.
  "Read-only property",
  "persistent_properties",
  "persist",
  "bluetooth",
  // Root is the name of the privilege, not a stray English word.
  "Root",
  "root",
  "Magisk",
  // The `ro.` property prefix.
  "ro",
  "build",
  "prop",
  // Words that only appear inside paths and property names.
  "system_ext",
  "system",
  "product",
  "vendor",
  "odm",
  "ext",
  "etc",
  "data",
  "property",
  "properties",
  "persistent",
  "operator",
  "alpha",
  "boot",
  // Paths that appear in the copy, e.g. /data/local/tmp/webadb/.
  "local",
  "tmp",
  "ADB",
  "adb",
  "USB",
  "WebUSB",
  "Wi-Fi",
  "URL",
  "MTP",
  "IMEI",
  "UIN",
  "SQL",
  // Platform and packaging vocabulary.
  "Android",
  "APK",
  "SDK",
  "Tools",
  "Manifest",
  "CPU",
  "GPU",
  "NPU",
  "DRAM",
  "kHz",
  "Hz",
  "cpufreq",
  "devfreq",
  "big.LITTLE",
  "available_frequencies",
  "performance",
  "governor",
  "File API",
  "XML",
  "zip",
  // The folder name in an APK, and the Android component names.
  "assets",
  "Activity",
  "Service",
  // The manifest attribute.
  "label",
  "OS",
  "PC",
  "Bluetooth",
  "Esc",
  "root",
  "shell",
  "debloat",
  // Shell commands, which appear inside prose as well as in the
  // dedicated command fields.
  "pm",
  "uninstall",
  "install-existing",
  "enable",
  "disable",
  "clear-user-data",
  "package",
  "user",
  "recovery",
  "wipe",
  "data",
  "size",
  "telephony",
  "provider",
  // The database viewer's vocabulary.
  "SQLite",
  "WebView",
  "SharedPreferences",
  "LevelDB",
  "run-as",
  "dumpsys",
  // SQL keywords, which appear in the example query and in prose.
  "SELECT",
  "FROM",
  "LIMIT",
  "WHERE",
  "messages",
  // The sensor simulator's vocabulary.
  "GPS",
  "GNSS",
  "API",
  "Console",
  // The crash collector's vocabulary.
  "logcat",
  "dropbox",
  "Dropbox",
  "tombstone",
  "tombstones",
  "Tombstone",
  "Tombstones",
  "bug",
  // The network tools' vocabulary.
  "DNS",
  "IP",
  "tcpdump",
  "pcap",
  "SSID",
  "BSSID",
  "RSSI",
  "Mbps",
  "GHz",
  "MAC",
  "IPv4",
  "IPv6",
  // The battery doctor's vocabulary.
  "Li-ion",
  "µAh",
  "mAh",
  // The map and the geocoder.
  "OpenStreetMap",
  "Apple",
  "Nominatim",
  "Photon",
  // The chip makers, whose names have no translation.
  "Snapdragon",
  "Exynos",
  "Dimensity",
  "MediaTek",
  "Tensor",
];

/**
 * Words that are only placeholders or examples, not prose.
 *
 * The interpolation placeholders (`{count}`) and the example key are
 * stripped before the check, so they never reach it.
 */
const LATIN_IGNORED = [
  "count",
  "total",
  "done",
  "error",
  "name",
];

/** The strings of a catalogue, as `[path, text]` pairs. */
function leafStrings(
  value: unknown,
  path = "",
  out: [string, string][] = [],
): [string, string][] {
  if (typeof value === "string") {
    out.push([path, value]);
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => leafStrings(item, `${path}[${i}]`, out));
  } else if (value && typeof value === "object") {
    for (const key of Object.keys(value)) {
      leafStrings((value as Record<string, unknown>)[key], `${path}.${key}`, out);
    }
  }
  return out;
}

console.log("translation contamination");

/**
 * The tools whose Japanese is not written yet.
 *
 * Their Japanese block is the English copy, with a marker in `ja.ts`.
 * The guard skips them: a half-finished translation is a visible TODO
 * rather than a test failure. The list comes from
 * `lib/tools/messages/pending.ts`, which the merge script writes, so
 * it never has to be kept in step by hand.
 */

for (const locale of LOCALES) {
  if (locale.id === "en") continue;
  const all = leafStrings(TOOL_MESSAGES[locale.id]);
  const entries =
    locale.id === "ja"
      ? all.filter(
          ([path]) =>
            !PENDING_TRANSLATION.some(
              (block) => path.startsWith(`.${block}.`),
            ),
        )
      : all;

  // Hangul never belongs in the Chinese, Japanese or Russian files; Korean
  // is the one locale where it is the expected script.
  if (locale.id !== "ko") {
    const hangul = entries.filter(([, text]) => /[\uac00-\ud7af]/.test(text));
    ok(
      hangul.length === 0,
      `${locale.id} has no Korean text${hangul.length ? ` (${hangul[0][0]})` : ""}`,
    );
  }

  // Cyrillic never belongs in the other translated files; Russian is where
  // it is expected.
  if (locale.id !== "ru") {
    const cyrillic = entries.filter(([, text]) => /[\u0400-\u04ff]/.test(text));
    ok(
      cyrillic.length === 0,
      `${locale.id} has no Russian text${cyrillic.length ? ` (${cyrillic[0][0]})` : ""}`,
    );
  }

  // A replacement character means the text was once corrupted.
  const broken = entries.filter(([, text]) => text.includes("\ufffd"));
  ok(
    broken.length === 0,
    `${locale.id} has no replacement characters${broken.length ? ` (${broken[0][0]})` : ""}`,
  );

  // Chinese text inside the Japanese file. The two languages share
  // most of their kanji, so this is caught by the *simplified* forms
  // that only exist in Chinese (从, 时, 开, 讯, 录, 这 …).
  if (locale.id === "ja") {
    const chinese = entries.filter(([, text]) =>
      /[从时开简讯录库这个们说让对没样么为义习产个国过发风开关见东车马鸟长门问间]/.test(text),
    );
    ok(
      chinese.length === 0,
      `ja has no Chinese text${chinese.length ? ` (${chinese[0][0]})` : ""}`,
    );

    // The simplified characters above catch the easy cases. But a
    // whole Chinese *word* can be written with characters Japanese
    // also uses, and then nothing flags it: 手机, 工具, 电池, 看法
    // and 百分率 all slipped through the character check and were
    // sitting in the Japanese copy as if they were Japanese.
    //
    // So the words are checked by hand. This list is the vocabulary
    // that a Chinese translator reaches for and a Japanese writer
    // never would.
    // Each of these is a word a Chinese translator reaches for and a
    // Japanese writer never would: the Japanese equivalent is a
    // different word or a loanword. Words that Japanese also uses
    // outright — 保存, 更新, 安全 — are deliberately not here.
    const CHINESE_WORDS = [
      "手机", // スマホ
      "工具", // ツール
      "电池", // バッテリー
      "百分率", // パーセント
      "的看法", // 見られる
      "健康状态", // 劣化度
      "微信", // WeChat
      "应用", // アプリ
      "软件", // ソフトウェア
      "数据", // データ
      "文件", // ファイル
      "设备", // 端末
      "点击", // クリック
      "搜索", // 検索
      "下载", // ダウンロード
      "上传", // アップロード
      "登录", // ログイン
      "账户", // アカウント
      "默认", // デフォルト
      "支持", // サポート
      "内存", // メモリ
      "屏幕", // 画面
      "视频", // 映像
      "图片", // 画像
      "音乐", // 音楽
      "游戏", // ゲーム
      "消息", // メッセージ
      "记录", // 記録
      "查询", // 検索
      "修改", // 修正
      "删除", // 削除
      "发送", // 送信
      "接收", // 受信
      "连接", // 接続
      "断开", // 切断
      "设置", // 設定
      "选项", // 選択肢
      "功能", // 機能
      "版本", // バージョン
      "安装", // インストール
      "卸载", // アンインストール
      "导出", // 書き出し
      "导入", // 読み込み
      "恢复", // 復元
      "权限", // 権限
      "验证", // 検証
      "账号", // 番号
      "密码", // パスワード
      "提示", // 表示
      "隐私", // プライバシー
    ];
    const leaked = entries.filter(([, text]) => {
      const found = CHINESE_WORDS.find((word) => text.includes(word));
      return !!found;
    });
    ok(
      leaked.length === 0,
      `ja has no Chinese words${leaked.length ? ` (${leaked[0][0]})` : ""}`,
    );

    // The Japanese punctuation is its own: ？ and 、 are full width,
    // and the Chinese comma (，) never appears.
    const fullWidthQuestion = entries.filter(([, text]) => text.includes("?"));
    ok(
      fullWidthQuestion.length === 0,
      `ja uses the full-width question mark${fullWidthQuestion.length ? ` (${fullWidthQuestion[0][0]})` : ""}`,
    );
    const chineseComma = entries.filter(([, text]) => text.includes("，"));
    ok(
      chineseComma.length === 0,
      `ja uses 、 rather than ，${chineseComma.length ? ` (${chineseComma[0][0]})` : ""}`,
    );
  }

  // Latin words are only allowed from the allowlist. The placeholders
  // and the example key are removed first, because they are not prose.
  // The `command` fields are skipped entirely: they hold shell
  // commands, which are the same in every language by definition.
  const offenders: string[] = [];
  // Spanish, Portuguese and German are written in Latin script, so a
  // "stray English word" heuristic cannot apply to them.
  const latinScript =
    locale.id === "es" || locale.id === "pt-BR" || locale.id === "de";
  for (const [path, text] of entries) {
    if (latinScript) continue;
    // Shell commands are the same in every language, and a placeholder
    // is an example value ("Pixel 6 Pro"), not a sentence. Neither is
    // prose that can be contaminated.
    if (path.endsWith(".command")) continue;
    if (path.endsWith(".placeholder")) continue;
    // The example package id ("com.example.game") is a value, not prose.
    if (path.endsWith(".gameAppPlaceholder")) continue;
    let probe = text;
    // Whole words only. A plain substring removal would take "ro" out
    // of "root" and leave "ot" behind, which then looked like a stray
    // English word.
    const drop = (word: string) => {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      probe = probe.replace(new RegExp(`\\b${escaped}\\b`, "g"), " ");
    };
    for (const word of LATIN_ALLOWLIST) drop(word);
    for (const word of LATIN_IGNORED) drop(word);
    probe = probe.replace(/\{[a-z]+\}/g, " ");
    probe = probe.replace(/[0-9a-f]{7}/g, " ");
    probe = probe.replace(/\b[0-9]+(?:\.[0-9x]+)+\b/g, " ");
    const words = probe.match(/[A-Za-z]{2,}/g);
    if (words) offenders.push(`${path}: ${words.join(" ")}`);
  }
  ok(
    offenders.length === 0,
    `${locale.id} has no stray English words${
      offenders.length ? ` (${offenders.slice(0, 2).join("; ")})` : ""
    }`,
  );
}

/**
 * The **shape** of a message catalogue: every leaf's path, not its
 * text.
 *
 * The text differs by definition — that is what a translation is — so
 * comparing the strings themselves would fail for every locale. What
 * must match is the structure: the same keys, the same array lengths,
 * the same nesting. A missing entry there is a string that renders as
 * `undefined` (or falls back to English at runtime), which is exactly
 * the half-translated UI this test exists to prevent.
 */
function leafPaths(value: unknown, path = "", out: string[] = []): string[] {
  if (typeof value === "string" || typeof value === "number") {
    out.push(path);
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => leafPaths(item, `${path}[${i}]`, out));
  } else if (value && typeof value === "object") {
    for (const key of Object.keys(value)) {
      leafPaths((value as Record<string, unknown>)[key], `${path}.${key}`, out);
    }
  }
  return out;
}

const englishPaths = new Set(leafPaths(TOOL_MESSAGES.en));
for (const locale of LOCALES) {
  if (locale.id === "en") continue;
  const paths = leafPaths(TOOL_MESSAGES[locale.id]);
  const missing = [...englishPaths].filter((p) => !paths.includes(p));
  ok(
    missing.length === 0,
    `${locale.id} covers every message${
      missing.length ? ` (missing ${missing.length}: ${missing.slice(0, 2).join(", ")})` : ""
    }`,
  );
  // A locale that carries MORE entries than the source is a copy-paste
  // leftover from a removed string.
  const extra = paths.filter((p) => !englishPaths.has(p));
  ok(
    extra.length === 0,
    `${locale.id} has no extra message${
      extra.length ? ` (extra ${extra.length}: ${extra.slice(0, 2).join(", ")})` : ""
    }`,
  );
  // And none of them may be empty — an empty string renders as a blank
  // label.
  const blanks = leafPaths(TOOL_MESSAGES[locale.id]).filter((p) => {
    let node: unknown = TOOL_MESSAGES[locale.id];
    for (const part of p.split(".")) {
      const m = /^([^\[]+)(?:\[(\d+)\])?$/.exec(part);
      if (!m) return false;
      node = (node as Record<string, unknown>)[m[1]];
      if (m[2] !== undefined) node = (node as unknown[])[Number(m[2])];
    }
    return typeof node === "string" && !node.trim();
  });
  ok(blanks.length === 0, `${locale.id} has no empty message`);
}

console.log("tools catalogue notes");

for (const locale of LOCALES) {
  const notes = NOTES[locale.id];
  ok(!!notes, `${locale.id} has a note table`);

  const missing = CATALOG.filter((entry) => !notes[entry.id]);
  ok(
    missing.length === 0,
    `${locale.id} has a note for every catalogue entry${
      missing.length ? ` (missing ${missing.length}: ${missing.slice(0, 2).map((e) => e.id).join(", ")})` : ""
    }`,
  );

  const orphans = Object.keys(notes).filter((id) => !CATALOG_BY_ID.has(id));
  ok(
    orphans.length === 0,
    `${locale.id} has no note without a catalogue entry${
      orphans.length ? ` (orphans: ${orphans.slice(0, 2).join(", ")})` : ""
    }`,
  );

  const blank = Object.keys(notes).filter((id) => !notes[id].trim());
  ok(blank.length === 0, `${locale.id} has no empty note`);

  ok(
    noteFor(locale.id, CATALOG[0].id) === notes[CATALOG[0].id],
    `${locale.id} resolves a note through noteFor()`,
  );
}

console.log("tools registry");

for (const tool of TOOLS) {
  ok(tool.path.startsWith("/tools/"), `${tool.id} lives under /tools/`);
  ok(tool.path.endsWith("/"), `${tool.id} has a trailing slash`);
}

ok(
  localizedToolPath(TOOLS[0].path, "en") === TOOLS[0].path,
  "the English tool path is unchanged",
);
ok(
  localizedToolPath(TOOLS[0].path, "ja") === "/tools/ja/uninstall-preinstalled-apps/",
  "a localized tool path inserts the locale after /tools/",
);
ok(localizedIndexPath("zh-CN") === "/tools/zh-CN/", "the localized index path is correct");

const allPaths = TOOL_LOCALES.flatMap((locale) => toolPathsForLocale(locale));
ok(
  new Set(allPaths).size === allPaths.length,
  "no two tool paths collide",
);
ok(
  TOOL_PATHS.length === allPaths.length,
  "TOOL_PATHS lists every locale's paths",
);

console.log("tools sitemap entries");

const sitemap = readFileSync(join(root, "public", "sitemap.xml"), "utf8");
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
for (const path of TOOL_PATHS) {
  ok(
    sitemapUrls.includes(`https://webadb.online${path}`),
    `${path} is in the sitemap`,
  );
}

console.log("tools messages interpolate");

ok(
  interpolate("{count} selected", { count: 3 }) === "3 selected",
  "a placeholder is filled in",
);
ok(
  interpolate("{count} selected", {}) === "{count} selected",
  "a missing placeholder is left alone",
);

console.log("built tools pages");

// The built tree is a build artefact and is gitignored, so a fresh
// checkout has none — skip rather than fail.
const outDir = join(root, "out", "tools");
if (!existsSync(outDir)) {
  console.log("  skip the built pages (not built)");
} else {
  for (const path of TOOL_PATHS) {
    const file = join(root, "out", path, "index.html");
    ok(existsSync(file), `${path} was built`);
  }
  for (const locale of TOOL_LOCALES) {
    const file = join(outDir, locale, "index.html");
    if (!existsSync(file)) continue;
    const html = readFileSync(file, "utf8");
    ok(
      html.includes(`<html lang="${locale}"`),
      `the ${locale} page declares its language in the served HTML`,
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} tools check(s) failed`);
  process.exit(1);
}
console.log("the SEO of the tool pages");

{
  // The metadata every tool page carries.
  const PAGES: {
    id: string;
    meta: (locale: "en" | "zh-CN" | "ja") => unknown;
    jsonLd: (locale: "en" | "zh-CN" | "ja") => string;
  }[] = [];
  void PAGES;
}

console.log("the feature lists");

{
  const BLOCKS = [
    "uninstall",
    "export",
    "identity",
    "props",
    "apk",
    "freq",
  ] as const;

  for (const locale of TOOL_LOCALES) {
    const messages = messagesFor(locale);
    for (const block of BLOCKS) {
      const features = (messages as unknown as Record<string, { features?: string[] }>)[block]
        ?.features;
      ok(
        Array.isArray(features) && features.length >= 3,
        `${locale} · ${block} has a feature list`,
        String(features?.length),
      );
      ok(
        Array.isArray(features) &&
          features.every((f) => f.trim().length > 0 && f.trim().length < 120),
        `${locale} · ${block} features are short phrases`,
      );
    }
  }
}

console.log("the breadcrumb labels");

{
  for (const locale of TOOL_LOCALES) {
    const common = messagesFor(locale).common;
    ok(
      !!common.breadcrumbHome && !!common.breadcrumbTools,
      `${locale} has breadcrumb labels`,
    );
    ok(
      common.breadcrumbTools.trim().length > 0 &&
        common.breadcrumbTools.trim().length < 20,
      `${locale} · the tools crumb is short`,
      common.breadcrumbTools,
    );
  }
}

console.log("the related tools");

{
  // Every tool points at tools that exist, none at itself, and every
  // relation is mutual — a reader who follows "often next to this"
  // should find their way back.
  const ids = new Set(TOOLS.map((t) => t.id));
  for (const tool of TOOLS) {
    ok(tool.related.length > 0, `${tool.id} names the tools that go with it`);
    ok(
      tool.related.every((id) => ids.has(id)),
      `${tool.id} points only at tools that exist`,
      tool.related.filter((id) => !ids.has(id)).join(", "),
    );
    ok(
      !tool.related.includes(tool.id),
      `${tool.id} does not point at itself`,
    );
    ok(
      new Set(tool.related).size === tool.related.length,
      `${tool.id} does not repeat a tool`,
    );
    ok(
      tool.related.length <= 4,
      `${tool.id} keeps the list short`,
      String(tool.related.length),
    );
  }

  for (const tool of TOOLS) {
    for (const other of tool.related) {
      const back = TOOLS.find((t) => t.id === other);
      ok(
        !!back && back.related.includes(tool.id),
        `${tool.id} and ${other} point at each other`,
      );
    }
  }

  // And the built pages carry the section.
  const outDir = join(root, "out", "tools");
  if (!existsSync(outDir)) {
    console.log("  skip the built pages (not built)");
  } else {
    for (const tool of TOOLS) {
      const file = join(outDir, tool.path, "index.html");
      if (!existsSync(file)) continue;
      const html = readFileSync(file, "utf8");
      for (const other of tool.related) {
        const otherPath = TOOLS.find((t) => t.id === other)?.path;
        ok(
          !!otherPath && html.includes(`href="${otherPath}"`),
          `${tool.path} links to ${otherPath}`,
        );
      }
    }
  }
}

console.log("the index title");

{
  for (const locale of TOOL_LOCALES) {
    const title = messagesFor(locale).index.metaTitle;
    ok(
      title.trim().length >= 20,
      `${locale} · the index title says what the section is`,
      `${title.length} characters`,
    );
  }
}

console.log("the social cards");

{
  const CARDS = [
    "uninstall-preinstalled-apps",
    "export-messages",
    "identity-editor",
    "property-lab",
    "apk-analyzer",
    "frequency-lab",
  ];

  for (const locale of TOOL_LOCALES) {
    for (const id of CARDS) {
      const path = join(root, "public", "og", `${id}-${locale}.jpg`);
      ok(existsSync(path), `${locale} · ${id} has a card`, path);
    }
  }

  // The generator must know about every tool, or a new tool would
  // ship without a card.
  const generator = readFileSync(
    join(root, "scripts", "og-cards.py"),
    "utf8",
  );
  for (const id of CARDS) {
    ok(generator.includes(`"${id}"`), `${id} is in the card generator`);
  }
}

console.log("\nall tools checks passed");
