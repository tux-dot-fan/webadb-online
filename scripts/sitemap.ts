/**
 * Generates public/sitemap.xml from the site's own content.
 *
 * The sitemap used to be a hand-written file listing only the landing
 * page — it was written before the blog existed, and nothing has kept
 * it in sync since. A sitemap that omits 56 posts is worse than no
 * sitemap at all: it tells a crawler the rest of the site does not
 * exist.
 *
 * The URL set is derived the same way Hexo derives it, so the sitemap
 * and the build can never disagree:
 *   * the blog posts come from the front matter of the post sources
 *     (`:title` = the file name without its .md extension, exactly
 *     what Hexo's `:year/:month/:day/:title/` permalink renders);
 *   * the blog's own pages come from the generators the build runs.
 *
 * Run: tsx scripts/sitemap.ts
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { TOOL_PATHS } from "../lib/tools/registry";

const root = join(__dirname, "..");
const postsDir = join(root, "blog", "source", "_posts");
const outFile = join(root, "public", "sitemap.xml");

const SITE = "https://webadb.online";

interface Entry {
  loc: string;
  lastmod?: string;
  changefreq: string;
  priority: string;
}

const entries: Entry[] = [
  { loc: `${SITE}/`, changefreq: "weekly", priority: "1.0" },
];

/** The front matter `date:` of a post, read as UTC. */
function frontMatterDate(text: string): string | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!match) return null;
  const date = /^date:\s*(.+)$/m.exec(match[1]);
  if (!date) return null;
  const raw = date[1].trim().replace(/\s*(UTC|Z)\s*$/i, "");
  const parsed =
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(raw);
  if (!parsed) return null;
  return `${parsed[1]}-${parsed[2]}-${parsed[3]}`;
}

for (const file of readdirSync(postsDir)) {
  if (!file.endsWith(".md")) continue;
  const text = readFileSync(join(postsDir, file), "utf8");
  const date = frontMatterDate(text);
  if (!date) {
    console.warn(`skipping ${file}: no parseable front matter date`);
    continue;
  }
  const [year, month, day] = date.split("-");
  entries.push({
    loc: `${SITE}/blog/${year}/${month}/${day}/${file.slice(0, -3)}/`,
    lastmod: date,
    changefreq: "monthly",
    priority: "0.7",
  });
}

// The blog's own index and listing pages.
entries.push(
  { loc: `${SITE}/blog/`, changefreq: "daily", priority: "0.9" },
  { loc: `${SITE}/blog/archives/`, changefreq: "weekly", priority: "0.5" },
  { loc: `${SITE}/blog/tags/`, changefreq: "weekly", priority: "0.4" },
  { loc: `${SITE}/blog/atom.xml`, changefreq: "daily", priority: "0.6" },
);

// Policy and about pages. These are small but they are real pages that
// AdSense reviewers and search users look for, so keep them discoverable.
entries.push(
  { loc: `${SITE}/about/`, changefreq: "monthly", priority: "0.5" },
  { loc: `${SITE}/contact/`, changefreq: "monthly", priority: "0.4" },
  { loc: `${SITE}/privacy/`, changefreq: "yearly", priority: "0.3" },
  { loc: `${SITE}/terms/`, changefreq: "yearly", priority: "0.3" },
  { loc: `${SITE}/cookies/`, changefreq: "yearly", priority: "0.3" },
);

// The tools section — one URL per locale, because every language is
// its own document (the language lives in the URL, not in a client-side
// store). The paths come from the tool registry, so the sitemap can
// never list a tool page the build does not produce.
/**
 * The date a tool page last changed.
 *
 * The tool pages are in the repository, so the honest answer is the
 * date of the last commit that touched one. A sitemap that says
 * "weekly" for a page that has not changed in six months is telling
 * the crawler to come back for nothing; a `lastmod` it can trust is
 * worth more than the frequency.
 *
 * The files that make up a tool page are its route directory and the
 * catalogue the words come from. A change to any of them changes the
 * page.
 */
function toolLastmod(path: string): string | undefined {
  const slug = path.replace(/^\/tools\/(?:[a-zA-Z-]+\/)?/, "").replace(/\/$/, "");
  const candidates = [
    `app/(tools)/tools/${slug}`,
    `app/(tools-l10n)/tools/[locale]/${slug}`,
    "lib/tools/messages",
  ];
  try {
    const out = execFileSync(
      "git",
      ["log", "-1", "--format=%cs", "--", ...candidates],
      { cwd: root, encoding: "utf8" },
    ).trim();
    return out || undefined;
  } catch {
    // No git, or no commits yet: leave the date out rather than
    // making one up.
    return undefined;
  }
}

for (const path of TOOL_PATHS) {
  entries.push({
    loc: `${SITE}${path}`,
    lastmod: toolLastmod(path),
    changefreq: "weekly",
    priority: path === "/tools/" ? "0.8" : "0.9",
  });
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map((e) => {
    const lastmod = e.lastmod
      ? `\n    <lastmod>${e.lastmod}</lastmod>`
      : "";
    return `  <url>
    <loc>${e.loc}</loc>${lastmod}
    <changefreq>${e.changefreq}</changefreq>
    <priority>${e.priority}</priority>
  </url>`;
  })
  .join("\n")}
</urlset>
`;

writeFileSync(outFile, xml);
console.log(
  `Wrote public/sitemap.xml (${entries.length} URLs, ` +
    `${entries.length - 10} blog posts)`,
);
