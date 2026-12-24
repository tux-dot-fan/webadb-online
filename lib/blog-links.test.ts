// Blog internal links must not rot.
//
// The blog's permalink is `:year/:month/:day/:title/`, and `:title` is
// the *file name* of the post, not its title. A post written as
// `2026-10-31-audio-contexts.md` therefore lives at
// /blog/2026/10/31/2026-10-31-audio-contexts/ — the date is in the URL
// twice. Hand-written links very easily drop the prefix and 404.
//
// Nothing in a static build catches that: Hexo renders the link, the
// page is copied to public/, and the broken reference only shows up
// when a reader clicks it. This test resolves every internal /blog/
// link in the repository against the set of URLs the build actually
// produces, so a stale link fails the build instead of a reader.
//
// The expected set is derived from the source of truth — the post
// front matter — the same way Hexo derives it:
//   * `:title`  = the post's file name without the .md extension
//   * `:year`   = the front matter `date`, read as UTC
//
// Run: npx tsx lib/blog-links.test.ts

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { TOOL_PATHS } from "./tools/registry";

const root = join(__dirname, "..");
const postsDir = join(root, "blog", "source", "_posts");

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

console.log("blog permalinks");

/** The front matter `date:` of a post, read as UTC. */
function frontMatterDate(text: string): string | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!match) return null;
  const date = /^date:\s*(.+)$/m.exec(match[1]);
  if (!date) return null;
  const raw = date[1].trim().replace(/\s*(UTC|Z)\s*$/i, "");
  const parsed = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(raw);
  if (!parsed) return null;
  return `${parsed[1]}-${parsed[2]}-${parsed[3]}`;
}

/** Every URL the blog build produces for a post. */
const postUrls = new Set<string>();

for (const file of readdirSync(postsDir)) {
  if (!file.endsWith(".md")) continue;
  const text = readFileSync(join(postsDir, file), "utf8");
  const date = frontMatterDate(text);
  ok(!!date, `${file} has a parseable front matter date`);
  if (!date) continue;
  const [year, month, day] = date.split("-");
  postUrls.add(`/blog/${year}/${month}/${day}/${file.slice(0, -3)}/`);
}

ok(postUrls.size > 0, `the posts yield a permalink each (${postUrls.size})`);

/**
 * The blog's own pages that are not posts. `/blog/` is the index,
 * `/blog/archives/` the archive list, `/blog/tags/` the tag list.
 *
 * The tools section's URLs are NOT hand-written here — they come from
 * the tool registry, which is the same source the sitemap generator
 * reads. A hand-written allowlist would be a second copy that could
 * drift; and a registry that lists a tool the build does not produce
 * would green-light a 404. The tools test asserts the built pages
 * exist, so the two checks together are honest.
 */
const STATIC_URLS = new Set([
  "/blog/",
  "/blog/archives/",
  "/blog/tags/",
  "/blog/atom.xml",
  "/blog/categories/",
  "/about/",
  "/contact/",
  "/privacy/",
  "/terms/",
  "/cookies/",
  ...TOOL_PATHS,
]);

/**
 * Collect the internal /blog/ links of a source file.
 *
 * Both the root-relative form ("/blog/...") and the absolute form
 * ("https://webadb.online/blog/...") count: a post that links to a
 * sibling post by its full URL is just as rot-prone as one that
 * links relatively, and the absolute form is what the older posts
 * actually use.
 */
function linksIn(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const found: string[] = [];
  // Markdown links and bare hrefs.
  for (const m of text.matchAll(/\]\((\/blog\/[^)\s]*)\)/g)) found.push(m[1]);
  for (const m of text.matchAll(/href=["'`](\/blog\/[^"'`\s]*)/g)) found.push(m[1]);
  // Absolute links to the same site.
  for (const m of text.matchAll(
    /https?:\/\/webadb\.online(\/blog\/[^)\s"'`#]*)/g,
  )) {
    found.push(m[1]);
  }
  // The tools section, which the posts link into as well. A post that
  // points at a tool page the build does not produce is the same rot
  // as a post that points at a missing post.
  for (const m of text.matchAll(/\]\((\/tools\/[^)\s]*)\)/g)) found.push(m[1]);
  for (const m of text.matchAll(
    /https?:\/\/webadb\.online(\/tools\/[^)\s"'`#]*)/g,
  )) {
    found.push(m[1]);
  }
  return found;
}

console.log("blog internal links");

function walk(dir: string, accept: (file: string) => boolean, out: string[] = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".git" || entry === "out") continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      walk(path, accept, out);
    } else if (accept(entry)) {
      out.push(path);
    }
  }
  return out;
}

const sources = [
  ...walk(join(root, "blog", "source"), (f) => f.endsWith(".md")),
  ...walk(join(root, "components"), (f) => f.endsWith(".tsx")),
  ...walk(join(root, "app"), (f) => f.endsWith(".tsx")),
];

let checked = 0;
for (const file of sources) {
  for (const link of linksIn(file)) {
    // Strip a query string or fragment — the path is what must exist.
    const url = link.split(/[?#]/)[0];
    if (!url.startsWith("/blog/") && !url.startsWith("/tools/")) continue;
    checked++;
    const known = postUrls.has(url) || STATIC_URLS.has(url);
    ok(known, `${url.replace(root, ".")} resolves (${file.replace(root, ".")})`);
  }
}

ok(checked > 0, `the repository has internal blog links to check (${checked})`);

console.log("sitemap");

/**
 * public/sitemap.xml is generated by scripts/sitemap.ts from the same
 * front matter the permalinks come from, so every URL in it must be a
 * URL the build actually produces — and every post must be in it.
 */
const sitemap = readFileSync(join(root, "public", "sitemap.xml"), "utf8");
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (m) => m[1],
);

ok(
  sitemapUrls.length > postUrls.size,
  `the sitemap lists the landing page and every post (${sitemapUrls.length})`,
);

for (const url of sitemapUrls) {
  const path = url.replace("https://webadb.online", "");
  if (path === "/") continue;
  ok(
    postUrls.has(path) || STATIC_URLS.has(path),
    `${path} in the sitemap resolves`,
  );
}

const listedPosts = new Set(
  sitemapUrls
    .map((u) => u.replace("https://webadb.online", ""))
    .filter((p) => postUrls.has(p)),
);
ok(
  listedPosts.size === postUrls.size,
  `the sitemap lists every post (${listedPosts.size}/${postUrls.size})`,
);

if (failures > 0) {
  console.error(`\n${failures} blog link check(s) failed`);
  process.exit(1);
}
console.log("\nall blog link checks passed");
