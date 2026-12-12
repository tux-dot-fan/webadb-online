// Every page of the blog must claim its own URL.
//
// Hexo gives a post page an absolute URL of its own (`page.permalink`),
// but the index, the pagination pages, the tag pages and the archive
// pages are plain data objects with no permalink at all. The theme used
// to fall back to `config.url + '/'` for those, so every listing page in
// the blog shipped the same og:url — the URL of the blog home page — and
// told a crawler that /blog/tags/adb/, /blog/page/2/ and
// /blog/archives/2026/ were all the same page.
//
// Nothing in a static build catches that. The pages render, they are
// copied into public/, and the only symptom is a search result that
// sends every visitor to the first page. This test pins the derivation
// (blog/lib/canonical-url.js) and then checks the built HTML, so a
// listing page that loses its own URL again fails the build.
//
// Run: npx tsx lib/blog-canonical.test.ts

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// blog/lib/canonical-url.js is plain CommonJS (hexo scripts are not
// TypeScript), so it is loaded through createRequire.
import { createRequire } from "node:module";
const require_ = createRequire(__filename);
const { canonicalUrl } = require_(
  join(__dirname, "..", "blog", "lib", "canonical-url.js")
) as { canonicalUrl: (routePath: string, siteUrl: string) => string };

const root = join(__dirname, "..");
const blogOut = join(root, "public", "blog");
const SITE = "https://webadb.online/blog";

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

console.log("blog canonical URLs");

ok(
  canonicalUrl("index.html", SITE) === "https://webadb.online/blog/",
  "the index page is /blog/"
);
ok(
  canonicalUrl("page/2/index.html", SITE) ===
    "https://webadb.online/blog/page/2/",
  "a pagination page is /blog/page/2/"
);
ok(
  canonicalUrl("tags/adb/index.html", SITE) ===
    "https://webadb.online/blog/tags/adb/",
  "a tag page is /blog/tags/adb/"
);
ok(
  canonicalUrl("archives/2026/index.html", SITE) ===
    "https://webadb.online/blog/archives/2026/",
  "an archive page is /blog/archives/2026/"
);
ok(
  canonicalUrl("2026/12/09/slug/index.html", SITE) ===
    "https://webadb.online/blog/2026/12/09/slug/",
  "a post page is /blog/2026/12/09/slug/"
);
ok(
  canonicalUrl("", SITE) === "https://webadb.online/blog/",
  "an empty route path falls back to /blog/"
);
ok(
  canonicalUrl("index.html", "https://webadb.online/blog/") ===
    "https://webadb.online/blog/",
  "a trailing slash on the site URL does not double up"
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

  // The canonical URL of a page, read out of the HTML it produced.
  const meta = (html: string, pattern: RegExp) => {
    const m = pattern.exec(html);
    return m ? m[1] : "";
  };

  const seen = new Map<string, string>();
  let wrong = 0;
  let duplicated = 0;

  for (const file of pages) {
    const html = readFileSync(file, "utf8");
    const og = meta(html, /property="og:url" content="([^"]*)"/);
    const canonical = meta(html, /rel="canonical" href="([^"]*)"/);

    // The URL the page is served at, from its path in public/blog/.
    const rel = file.slice(blogOut.length).replace(/\\/g, "/");
    const served = SITE + rel.replace(/index\.html$/, "");

    if (og !== served || canonical !== served) {
      if (wrong < 5) {
        console.log(
          `  FAIL ${rel} claims ${og || "(no og:url)"} / ${canonical || "(no canonical)"} instead of ${served}`
        );
      }
      wrong++;
      continue;
    }

    const previous = seen.get(og);
    if (previous) {
      // The index page and a pagination page may both be "the first
      // page" of a list, but nothing else may share a URL.
      if (previous !== rel) {
        if (duplicated < 5) {
          console.log(`  FAIL ${og} is claimed by both ${previous} and ${rel}`);
        }
        duplicated++;
      }
    } else {
      seen.set(og, rel);
    }
  }

  ok(wrong === 0, `every page claims its own URL (${wrong} wrong)`);
  ok(duplicated === 0, `no two pages claim the same URL (${duplicated} shared)`);
}

if (failures > 0) {
  console.error(`\n${failures} blog canonical URL check(s) failed`);
  process.exit(1);
}
console.log("\nall blog canonical URL checks passed");
