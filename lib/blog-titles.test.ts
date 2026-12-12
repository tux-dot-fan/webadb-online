// Every page of the blog must have a UNIQUE <title>.
//
// The blog home page, its pagination pages, the tag pages, the tag index,
// the category pages and the archive pages (index / year / month, each of
// them paginated) all used to derive their title from the same three
// theme helpers — is_archive(), is_category(), is_tag() — which describe
// the LISTING, not the page. Every page of a listing answers them the
// same way, so /blog/page/2/ claimed to be /blog/, /blog/tags/adb/page/2/
// claimed to be /blog/tags/adb/, and the tag index page claimed the blog
// home page's title. 38 of the blog's 197 pages shipped 11 titles
// between them.
//
// The archive month had a second, quieter defect: the generator pads the
// URL segment (archives/2026/09/) but passes the raw month (9) into the
// page data, so the title said "2026/9" while the URL said "2026/09" —
// the page claimed a different slug than the one it serves.
//
// Nothing in a static build catches that. The pages render, the HTML is
// valid, and the only symptom is a crawler that sees many URLs claiming
// to be the same document. So this test pins the derivation
// (blog/lib/page-title.js) and then checks the built HTML.
//
// Run: npx tsx lib/blog-titles.test.ts

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { JSDOM } from "jsdom";

// blog/lib/page-title.js is plain CommonJS (hexo scripts are not
// TypeScript), so it is loaded through createRequire.
const require_ = createRequire(__filename);
const { pageTitle } = require_(
  join(__dirname, "..", "blog", "lib", "page-title.js")
) as {
  pageTitle: (
    descriptor: Record<string, unknown>,
    options: {
      siteTitle: string;
      translate: (key: string, ...args: unknown[]) => string;
    }
  ) => {
    label: string;
    title: string;
    segments: { text?: string; key?: string; args?: unknown[] }[];
    spec: { segments: unknown[]; site: string } | null;
  };
};

const root = join(__dirname, "..");
const blogOut = join(root, "public", "blog");
const SITE = "webadb.online blog";

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

// The theme's own English strings (themes/landscape/languages/en.yml) and
// the same substitution hexo-i18n's vsprintf performs.
const EN: Record<string, string> = {
  archive_a: "Archives",
  archive_b: "Archives: %s",
  category: "Category",
  tag: "Tag",
  tags: "Tags",
  page: "Page %d",
};

function translate(key: string, ...args: unknown[]): string {
  const template = EN[key] || key;
  let i = 0;
  return template.replace(/%[sd]/g, (m) =>
    i < args.length ? String(args[i++]) : m
  );
}

const title = (descriptor: Record<string, unknown>) =>
  pageTitle(descriptor, { siteTitle: SITE, translate });

console.log("blog page titles");

// --- the matrix of (listing kind × page number) -------------------------

ok(
  title({ kind: "index" }).title === SITE,
  "the blog home page carries the bare site title"
);

ok(
  title({ kind: "index", page: 2 }).title === `Page 2 | ${SITE}`,
  "the blog home page 2 names its page number"
);

ok(
  title({ kind: "tag-index" }).title === `Tags | ${SITE}`,
  "the tag index page names the tag listing"
);

ok(
  title({ kind: "tag", tag: "adb" }).title === `Tag: adb | ${SITE}`,
  "a tag page names its tag"
);

ok(
  title({ kind: "tag", tag: "adb", page: 2 }).title ===
    `Tag: adb - Page 2 | ${SITE}`,
  "a tag page 2 names both the tag and the page"
);

ok(
  title({ kind: "category", category: "notes" }).title ===
    `Category: notes | ${SITE}`,
  "a category page names its category"
);

ok(
  title({ kind: "archive" }).title === `Archives | ${SITE}`,
  "the archive index page names the archive listing"
);

ok(
  title({ kind: "archive", page: 2 }).title === `Archives - Page 2 | ${SITE}`,
  "the archive index page 2 names its page number"
);

ok(
  title({ kind: "archive", year: 2026 }).title === `Archives: 2026 | ${SITE}`,
  "an archive year page names its year"
);

ok(
  title({ kind: "archive", year: 2026, month: 9 }).title ===
    `Archives: 2026/09 | ${SITE}`,
  "an archive month page zero-pads the month to match the URL"
);

ok(
  title({ kind: "archive", year: 2026, month: 9, page: 3 }).title ===
    `Archives: 2026/09 - Page 3 | ${SITE}`,
  "an archive month page 3 names both the month and the page"
);

ok(
  title({ kind: "post", title: "A post title" }).title ===
    `A post title | ${SITE}`,
  "a post carries its own title"
);

// Every row of the matrix must be distinct — that is the whole point.
const MATRIX: Record<string, unknown>[] = [
  { kind: "index" },
  { kind: "index", page: 2 },
  { kind: "tag-index" },
  { kind: "tag", tag: "adb" },
  { kind: "tag", tag: "adb", page: 2 },
  { kind: "category", category: "notes" },
  { kind: "category", category: "notes", page: 2 },
  { kind: "archive" },
  { kind: "archive", page: 2 },
  { kind: "archive", year: 2026 },
  { kind: "archive", year: 2026, page: 2 },
  { kind: "archive", year: 2026, month: 9 },
  { kind: "archive", year: 2026, month: 9, page: 3 },
  { kind: "post", title: "A post title" },
];

const seen = new Map<string, string>();
let duplicates = 0;
for (const descriptor of MATRIX) {
  const t = title(descriptor).title;
  const previous = seen.get(t);
  if (previous) {
    duplicates++;
    console.log(
      `  FAIL duplicate title "${t}" — also produced by ${previous}`
    );
  } else {
    seen.set(t, JSON.stringify(descriptor));
  }
}
ok(duplicates === 0, `the matrix has ${MATRIX.length} distinct titles`);

// A post's title is content, not chrome: it is never localized, so it
// must not carry a translation spec.
ok(
  title({ kind: "post", title: "A post title" }).spec === null,
  "a post ships no translation spec"
);

// The blog home page has nothing to translate either.
ok(
  title({ kind: "index" }).spec === null,
  "the blog home page ships no translation spec"
);

// A listing page does — and the spec carries the same segments the
// build rendered, so the browser can rebuild the title in the visitor's
// language.
const tagSpec = title({ kind: "tag", tag: "adb", page: 2 }).spec;
ok(tagSpec !== null, "a tag page ships a translation spec");
ok(
  !!tagSpec &&
    JSON.stringify(tagSpec.segments) ===
      JSON.stringify([
        { key: "tag" },
        { text: ": adb" },
        { text: " - " },
        { key: "page", args: [2] },
      ]),
  "the spec carries the segments the title is built from"
);
ok(tagSpec?.site === SITE, "the spec carries the site title");

// The archive month spec carries the PADDED month, so the browser
// rebuilds "Archives: 2026/09" and not "Archives: 2026/9".
const monthSpec = title({ kind: "archive", year: 2026, month: 9 }).spec;
ok(
  !!monthSpec &&
    JSON.stringify(monthSpec.segments).includes('"2026/09"'),
  "the archive month spec carries the zero-padded month"
);

console.log("blog built pages");

if (!existsSync(blogOut)) {
  // The blog output is a build artefact (public/blog/ is gitignored), so
  // a checkout without a build has nothing to check. The unit checks
  // above still ran.
  console.log(
    "  skip public/blog/ is not built — run `npm run blog:build` to check the rendered pages"
  );
} else {
  const pages: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (entry === "index.html") pages.push(path);
    }
  };
  walk(blogOut);

  ok(pages.length > 0, `the blog build produced pages (${pages.length})`);

  const meta = (html: string, pattern: RegExp) => {
    const m = pattern.exec(html);
    return m ? m[1] : "";
  };

  // Every built page's title, grouped.
  const groups = new Map<string, string[]>();
  for (const path of pages) {
    const html = readFileSync(path, "utf8");
    const t = meta(html, /<title[^>]*>([^<]*)<\/title>/).trim();
    const list = groups.get(t);
    if (list) list.push(path.slice(blogOut.length));
    else groups.set(t, [path.slice(blogOut.length)]);
  }

  const dupGroups = [...groups.entries()].filter(([, files]) => files.length > 1);
  for (const [t, files] of dupGroups) {
    console.log(`  FAIL ${files.length} pages share the title "${t}":`);
    for (const f of files.slice(0, 5)) console.log(`         ${f}`);
  }
  ok(
    dupGroups.length === 0,
    `every built page has a unique title (${groups.size} titles for ${pages.length} pages)`
  );

  // The pagination pages must say which page they are — the whole defect
  // was that page 2 shipped page 1's title.
  const paginated = pages.filter((p) => /\/page\/\d+\/index\.html$/.test(p));
  ok(paginated.length > 0, `the blog has pagination pages (${paginated.length})`);
  let unnamed = 0;
  for (const path of paginated) {
    const html = readFileSync(path, "utf8");
    const n = path.match(/\/page\/(\d+)\/index\.html$/)![1];
    const t = meta(html, /<title[^>]*>([^<]*)<\/title>/);
    if (!new RegExp(`Page ${n}\\b`).test(t)) {
      unnamed++;
      console.log(`  FAIL ${path.slice(blogOut.length)} does not name its page: "${t}"`);
    }
  }
  ok(unnamed === 0, "every pagination page names its page number");

  // The archive months in the titles must match the URL segments.
  let mismatched = 0;
  for (const path of pages) {
    const m = path.slice(blogOut.length).match(
      /\/archives\/(\d{4})\/(\d{2})\/index\.html$/
    );
    if (!m) continue;
    const html = readFileSync(path, "utf8");
    const t = meta(html, /<title[^>]*>([^<]*)<\/title>/);
    if (!t.includes(`${m[1]}/${m[2]}`)) {
      mismatched++;
      console.log(
        `  FAIL ${path.slice(blogOut.length)} claims "${t}" but its URL says ${m[1]}/${m[2]}`
      );
    }
  }
  ok(mismatched === 0, "every archive month title matches its URL segment");

  // The tag index must not claim the blog home page's title.
  const homeTitle = meta(
    readFileSync(join(blogOut, "index.html"), "utf8"),
    /<title[^>]*>([^<]*)<\/title>/
  ).trim();
  const tagIndexTitle = meta(
    readFileSync(join(blogOut, "tags", "index.html"), "utf8"),
    /<title[^>]*>([^<]*)<\/title>/
  ).trim();
  ok(
    homeTitle !== tagIndexTitle,
    `the tag index does not claim the blog home title (${tagIndexTitle})`
  );

  // The listing pages carry the translation spec, and the spec is valid
  // JSON that rebuilds the same English title the crawler reads.
  const specPages = pages.filter((p) => p !== join(blogOut, "index.html"));
  let broken = 0;
  let specCount = 0;
  for (const path of specPages) {
    const html = readFileSync(path, "utf8");
    const raw = meta(html, /data-i18n-title-spec='([^']*)'/);
    if (!raw) continue;
    specCount++;
    let spec: { segments: { text?: string; key?: string; args?: unknown[] }[]; site: string };
    try {
      spec = JSON.parse(raw);
    } catch (err) {
      broken++;
      console.log(`  FAIL ${path.slice(blogOut.length)} has an unparseable spec`);
      continue;
    }
    // Rebuild the English title from the spec the way the browser does.
    let label = "";
    for (const part of spec.segments) {
      if (typeof part.text === "string") {
        label += part.text;
        continue;
      }
      if (!part.key) continue;
      label += translate(part.key, ...(part.args || []));
    }
    const rebuilt = label ? `${label} | ${spec.site}` : spec.site;
    const rendered = meta(html, /<title[^>]*>([^<]*)<\/title>/).trim();
    if (rebuilt !== rendered) {
      broken++;
      console.log(
        `  FAIL ${path.slice(blogOut.length)}: the spec rebuilds "${rebuilt}" but the page says "${rendered}"`
      );
    }
  }
  ok(broken === 0, `every title spec rebuilds its own page (${specCount} specs)`);

  // A post's title is content: it must not carry a spec, because the
  // browser would then rebuild a title it has no translated word for.
  const postPages = pages.filter((p) =>
    /\/\d{4}\/\d{2}\/\d{2}\/[^/]+\/index\.html$/.test(p)
  );
  ok(postPages.length > 0, `the blog has post pages (${postPages.length})`);
  let specOnPost = 0;
  for (const path of postPages) {
    const html = readFileSync(path, "utf8");
    if (/data-i18n-title-spec=/.test(html)) {
      specOnPost++;
      console.log(`  FAIL ${path.slice(blogOut.length)} (a post) carries a title spec`);
    }
  }
  ok(specOnPost === 0, "no post page carries a translation spec");

  // The social cards reuse the computed title instead of falling back to
  // the site title on every listing page.
  let ogFallback = 0;
  for (const path of pages) {
    const html = readFileSync(path, "utf8");
    const og = meta(html, /<meta property="og:title" content="([^"]*)"/);
    const t = meta(html, /<title[^>]*>([^<]*)<\/title>/).trim();
    if (!og) {
      ogFallback++;
      continue;
    }
    if (og !== t.replace(" | ", " · ")) {
      ogFallback++;
      console.log(
        `  FAIL ${path.slice(blogOut.length)}: og:title "${og}" does not match the title "${t}"`
      );
    }
  }
  ok(ogFallback === 0, "every page's og:title matches its own title");
}

console.log("blog title runtime");

// The browser half of the feature: the build hands the title's parts to
// the page as a JSON spec, and js/i18n.js rebuilds the title in the
// visitor's language. Both sides have to consume the SAME args — the
// dictionary keeps the format placeholders ("Page %d", "Archives: %s"),
// so the client substitutes them itself.
{
  const script = readFileSync(
    join(root, "blog", "themes", "landscape", "source", "js", "i18n.js"),
    "utf8"
  );

  // The theme's own strings (themes/landscape/languages/*.yml).
  const DICT: Record<string, Record<string, string>> = {
    en: {
      archive_a: "Archives",
      archive_b: "Archives: %s",
      category: "Category",
      tag: "Tag",
      tags: "Tags",
      page: "Page %d",
    },
    "zh-CN": {
      archive_a: "归档",
      archive_b: "归档：%s",
      category: "目录",
      tag: "标签",
      tags: "标签",
      page: "第 %d 页",
    },
  };

  const spec = JSON.stringify({
    segments: [
      { key: "archive_b", args: ["2026/09"] },
      { text: " - " },
      { key: "page", args: [3] },
    ],
    site: SITE,
  });

  const page = `<!doctype html><html><head>
    <title data-i18n-title-spec='${spec}'>Archives: 2026/09 - Page 3 | ${SITE}</title>
  </head><body></body></html>`;

  const dom = new JSDOM(page, {
    url: "http://localhost/blog/archives/2026/09/page/3/",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const win = dom.window as unknown as Window & {
    __WEBADB_I18N__: unknown;
    __WEBADB_LOCALES__: unknown;
    eval(code: string): unknown;
  };
  win.__WEBADB_I18N__ = DICT;
  win.__WEBADB_LOCALES__ = [{ id: "en", label: "English", native: "English" }];
  win.eval(script);

  const title = dom.window.document.querySelector("title") as HTMLTitleElement;
  ok(
    title.textContent === "Archives: 2026/09 - Page 3 | " + SITE,
    `the English title is left as the build rendered it (${title.textContent})`
  );

  // A Chinese visitor gets the translated words AND the same arguments.
  dom.window.document.documentElement.setAttribute("data-locale", "zh-CN");
  const other = new JSDOM(page, {
    url: "http://localhost/blog/archives/2026/09/page/3/?lang=zh-CN",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const otherWin = other.window as unknown as Window & {
    __WEBADB_I18N__: unknown;
    __WEBADB_LOCALES__: unknown;
    eval(code: string): unknown;
  };
  otherWin.__WEBADB_I18N__ = DICT;
  otherWin.__WEBADB_LOCALES__ = [
    { id: "en", label: "English", native: "English" },
    { id: "zh-CN", label: "Chinese", native: "简体中文" },
  ];
  otherWin.eval(script);

  const zhTitle = other.window.document.querySelector("title") as HTMLTitleElement;
  ok(
    zhTitle.textContent === `归档：2026/09 - 第 3 页 | ${SITE}`,
    `the title is rebuilt in the visitor's language (${zhTitle.textContent})`
  );

  dom.window.close();
  other.window.close();
}

if (failures > 0) {
  console.error(`\n${failures} blog title check(s) failed`);
  process.exit(1);
}
console.log("\nall blog title checks passed");
