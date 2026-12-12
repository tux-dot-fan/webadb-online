// Every page of the blog must describe ITSELF.
//
// All 197 pages used to ship the same `og:description` — the site-wide
// string from _config.yml — and none of them shipped a
// `<meta name="description">` at all. A crawler then saw 197 URLs
// claiming to be the same document, described by the same sentence.
//
// The description is derived in blog/lib/page-description.js, from the
// same descriptor the <title> uses (blog/lib/page-descriptor.js), so
// the two cannot disagree about what a page is:
//
//   a post            its own excerpt, in words
//   the blog home     the site's own description
//   a listing page    what the listing is, and which page of it
//
// The description is composed so that its UNIQUE part comes first and
// the site's blurb last: a description that is cut to a length crawlers
// accept would otherwise lose its unique part and collapse every page
// of a paginated listing back into the same sentence.
//
// Run: npx tsx lib/blog-descriptions.test.ts

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

// blog/lib/page-description.js is plain CommonJS (hexo scripts are not
// TypeScript), so it is loaded through createRequire.
const require_ = createRequire(__filename);
const { pageDescription } = require_(
  join(__dirname, "..", "blog", "lib", "page-description.js")
) as {
  pageDescription: (
    descriptor: Record<string, unknown>,
    options: {
      siteTitle: string;
      siteDescription: string;
      subtitle: string;
      max?: number;
    }
  ) => string;
};

const root = join(__dirname, "..");
const blogOut = join(root, "public", "blog");
const SITE = "webadb.online blog";
const SITE_DESCRIPTION =
  "Engineering notes from building webadb.online: WebUSB + ya-webadb " +
  "internals, app manager, logcat streaming, and the macOS-style chrome.";
const SUBTITLE =
  "Run ADB fully in your browser — release notes, deep dives, and field reports.";

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

const describe_ = (
  descriptor: Record<string, unknown>,
  max?: number
): string =>
  pageDescription(descriptor, {
    siteTitle: SITE,
    siteDescription: SITE_DESCRIPTION,
    subtitle: SUBTITLE,
    ...(max ? { max } : {}),
  });

console.log("blog page descriptions");

// --- each kind of page describes itself ---------------------------------

ok(
  describe_({ kind: "post", excerpt: "A post about HID." }) === "A post about HID.",
  "a post describes itself with its own words"
);

ok(
  describe_({ kind: "index" }) === SITE_DESCRIPTION,
  "the blog home page carries the site's own description"
);

ok(
  describe_({ kind: "index", page: 2 }).startsWith("Page 2 of the " + SITE),
  "the blog home page 2 names its page number"
);

ok(
  describe_({ kind: "tag", tag: "adb" }).startsWith("Posts tagged “adb”"),
  "a tag page names its tag"
);

ok(
  describe_({ kind: "tag", tag: "adb", page: 2 }).startsWith(
    "Page 2 of the “adb” tag"
  ),
  "a tag page 2 names both the tag and the page"
);

ok(
  describe_({ kind: "category", category: "notes" }).startsWith(
    "Posts in the “notes” category"
  ),
  "a category page names its category"
);

ok(
  describe_({ kind: "tag-index" }).startsWith("Every tag in the " + SITE),
  "the tag index page says it lists every tag"
);

ok(
  describe_({ kind: "archive" }).startsWith("Every post published on the " + SITE),
  "the archive index page says it lists every post"
);

ok(
  describe_({ kind: "archive", year: 2026 }).startsWith(
    "Posts published in 2026"
  ),
  "an archive year page names its year"
);

ok(
  describe_({ kind: "archive", year: 2026, month: 9 }).startsWith(
    "Posts published in 2026/09"
  ),
  "an archive month page zero-pads the month to match the URL"
);

// --- the whole matrix must be distinct ---------------------------------

const MATRIX: Record<string, unknown>[] = [
  { kind: "index" },
  { kind: "index", page: 2 },
  { kind: "index", page: 3 },
  { kind: "tag-index" },
  { kind: "tag", tag: "adb" },
  { kind: "tag", tag: "adb", page: 2 },
  { kind: "tag", tag: "hid" },
  { kind: "category", category: "notes" },
  { kind: "category", category: "notes", page: 2 },
  { kind: "archive" },
  { kind: "archive", page: 2 },
  { kind: "archive", year: 2026 },
  { kind: "archive", year: 2026, page: 2 },
  { kind: "archive", year: 2026, month: 9 },
  { kind: "archive", year: 2026, month: 9, page: 3 },
  { kind: "post", excerpt: "One post." },
  { kind: "post", excerpt: "Another post." },
];

const seen = new Map<string, string>();
let duplicates = 0;
for (const descriptor of MATRIX) {
  const d = describe_(descriptor);
  const previous = seen.get(d);
  if (previous) {
    duplicates++;
    console.log(
      `  FAIL duplicate description "${d}" — also produced by ${previous}`
    );
  } else {
    seen.set(d, JSON.stringify(descriptor));
  }
}
ok(duplicates === 0, `the matrix has ${MATRIX.length} distinct descriptions`);

// --- the length a crawler will accept -----------------------------------

let tooLong = 0;
for (const descriptor of MATRIX) {
  const d = describe_(descriptor);
  if (d.length > 200) {
    tooLong++;
    console.log(`  FAIL ${d.length} characters: "${d}"`);
  }
}
ok(tooLong === 0, "every description is at most 200 characters");

// --- the unique part survives the cut -----------------------------------

// A description that is cut must keep the part that tells it apart from
// its siblings: the site's blurb is the part that may go.
const longTag = "a-very-long-tag-name-that-goes-on-and-on-and-on-for-a-while";
const tagDescription = describe_({ kind: "tag", tag: longTag }, 80);
ok(
  tagDescription.startsWith("Posts tagged “" + longTag.slice(0, 20)),
  "a cut description keeps its unique part first"
);
ok(
  !tagDescription.includes("Run ADB fully"),
  "a cut description drops the site's blurb, not its own name"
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

  // Every page has a description, and it is the same one in all three
  // places a crawler looks: <meta name="description">, og:description and
  // twitter:description.
  let missing = 0;
  let mismatched = 0;
  for (const path of pages) {
    const html = readFileSync(path, "utf8");
    const description = meta(html, /<meta name="description" content="([^"]*)"/);
    if (!description) {
      missing++;
      console.log(`  FAIL ${path.slice(blogOut.length)} has no description`);
      continue;
    }
    const og = meta(html, /<meta property="og:description" content="([^"]*)"/);
    const twitter = meta(html, /<meta name="twitter:description" content="([^"]*)"/);
    if (og !== description || twitter !== description) {
      mismatched++;
      console.log(
        `  FAIL ${path.slice(blogOut.length)}: description "${description}" but og "${og}" / twitter "${twitter}"`
      );
    }
  }
  ok(missing === 0, "every page has a meta description");
  ok(
    mismatched === 0,
    "every page's og:description and twitter:description match it"
  );

  // No two pages describe themselves the same way — that was the defect.
  const groups = new Map<string, string[]>();
  for (const path of pages) {
    const html = readFileSync(path, "utf8");
    const description = meta(html, /<meta name="description" content="([^"]*)"/);
    const list = groups.get(description);
    if (list) list.push(path.slice(blogOut.length));
    else groups.set(description, [path.slice(blogOut.length)]);
  }
  const dupGroups = [...groups.entries()].filter(([, files]) => files.length > 1);
  for (const [d, files] of dupGroups) {
    console.log(`  FAIL ${files.length} pages share the description "${d}":`);
    for (const f of files.slice(0, 5)) console.log(`         ${f}`);
  }
  ok(
    dupGroups.length === 0,
    `every built page has a unique description (${groups.size} descriptions for ${pages.length} pages)`
  );

  // A post describes itself with its own words, not with the site's.
  const postPages = pages.filter((p) =>
    /\/\d{4}\/\d{2}\/\d{2}\/[^/]+\/index\.html$/.test(p)
  );
  ok(postPages.length > 0, `the blog has post pages (${postPages.length})`);
  let siteWide = 0;
  for (const path of postPages) {
    const html = readFileSync(path, "utf8");
    const description = meta(html, /<meta name="description" content="([^"]*)"/);
    if (description === SITE_DESCRIPTION) {
      siteWide++;
      console.log(
        `  FAIL ${path.slice(blogOut.length)} describes itself with the site's description`
      );
    }
  }
  ok(
    siteWide === 0,
    "no post page describes itself with the site's description"
  );
}

if (failures > 0) {
  console.error(`\n${failures} blog description check(s) failed`);
  process.exit(1);
}
console.log("\nall blog description checks passed");
