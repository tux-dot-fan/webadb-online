// Every listing page must show EXCERPTS, not whole posts.
//
// Not one of the blog's 57 posts carries a `<!-- more -->` marker or an
// `excerpt` in its front matter, so hexo's own excerpt filter left
// `post.excerpt` empty on every one of them. landscape renders
// `post.content` — the WHOLE body — whenever the excerpt is empty, so
// the blog home page carried all ten of its posts in full: 284 KB for
// the home page, 2.2 MB for the last pagination page, and every tag,
// category and archive listing the same.
//
// The excerpt is built at render time (blog/lib/post-excerpt.js,
// wired in by blog/scripts/post-excerpt.js) instead of in an
// `after_post_render` filter: hexo caches the rendered post in
// blog/db.json and only re-renders a post whose source changed, so a
// filter would keep serving the excerpts of the build in which it was
// written.
//
// This test pins the pure function, and then checks the built HTML:
// a listing page shows the excerpt and the "Read More" link, a post
// page shows the whole body with the "more" anchor in it, and the
// listing pages are small again.
//
// Run: npx tsx lib/blog-excerpt.test.ts

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

// blog/lib/post-excerpt.js is plain CommonJS (hexo scripts are not
// TypeScript), so it is loaded through createRequire.
const require_ = createRequire(__filename);
const {
  buildExcerpt,
  truncateHtml,
  htmlToText,
  postExcerptParts,
  MORE_ANCHOR,
} = require_(
  join(__dirname, "..", "blog", "lib", "post-excerpt.js")
) as {
  buildExcerpt: (
    html: string,
    options?: { limit?: number }
  ) => { excerpt: string; content: string; more: string } | null;
  truncateHtml: (
    html: string,
    limit: number
  ) => { html: string; cut: number; truncated: boolean };
  htmlToText: (html: string) => string;
  postExcerptParts: (
    post: { excerpt?: string; content?: string },
    options?: { limit?: number }
  ) => { excerpt: string; content: string; hasMore: boolean };
  MORE_ANCHOR: string;
};

const root = join(__dirname, "..");
const blogOut = join(root, "public", "blog");

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

console.log("post excerpts");

// --- the cut ------------------------------------------------------------

const cut = truncateHtml(
  "<p>Hello there, this is a fairly long sentence of prose.</p>",
  20
);
ok(cut.truncated, "a long post is cut");
ok(
  cut.html.startsWith("<p>Hello there,"),
  `the cut is made at a word boundary (${cut.html})`
);
ok(cut.html.endsWith("</p>"), "the tags left open at the cut are closed");
ok(cut.html.includes("…"), "the cut is marked with an ellipsis");

// A tag that opens AFTER the cut must not be closed by the excerpt —
// the excerpt does not contain it.
const nested = truncateHtml("<p>Some text here</p><div>later</div>", 8);
ok(
  !nested.html.includes("</div>"),
  `a tag that opens after the cut is left alone (${nested.html})`
);

// A post shorter than the limit is not cut at all.
const short = truncateHtml("<p>Short.</p>", 260);
ok(!short.truncated, "a short post is not cut");
ok(short.html === "<p>Short.</p>", "a short post keeps its whole body");

// --- the excerpt and the content ----------------------------------------

// Long enough to be cut: the excerpt holds 260 visible characters.
const body =
  "<p>" +
  "The first paragraph of the post, which is long enough to be cut " +
  "somewhere in the middle of it, and it goes on a little longer than " +
  "that so that the cut really does land inside this first paragraph. " +
  "Then a second paragraph that is not in the excerpt at all, because " +
  "the excerpt stops long before it.</p>";
const built = buildExcerpt(body)!;
ok(built !== null, "a post with a body has an excerpt");
ok(
  htmlToText(built.excerpt).length < htmlToText(body).length,
  "the excerpt is shorter than the post"
);
ok(
  built.content.includes(MORE_ANCHOR),
  "the content carries the \"more\" anchor"
);
ok(
  built.content.replace(MORE_ANCHOR, "") === body,
  "the content is the post, with the anchor dropped in"
);
ok(
  built.more.length > 0 && body.endsWith(built.more),
  "the part after the excerpt is the rest of the post"
);

// A post that says nothing has no excerpt.
ok(buildExcerpt("") === null, "an empty post has no excerpt");
ok(
  buildExcerpt("   \n  ") === null,
  "a post of whitespace has no excerpt"
);

// --- what a post page and a listing page get ---------------------------

const parts = postExcerptParts({ content: body });
ok(parts.hasMore, "a post with more to read says so");
ok(
  parts.excerpt.length < parts.content.length,
  "the listing page gets less than the post page"
);
ok(
  parts.content.includes(MORE_ANCHOR),
  "the post page gets the anchor the \"Read More\" link points at"
);

// A post that carries an excerpt of its own keeps it — hexo has already
// cut the post and dropped the anchor in.
const own = postExcerptParts({
  excerpt: "<p>My own excerpt.</p>",
  content: "<p>My own excerpt.</p>" + MORE_ANCHOR + "<p>The rest.</p>",
});
ok(
  own.excerpt === "<p>My own excerpt.</p>",
  "a post with an excerpt of its own keeps it"
);
ok(own.hasMore, "a post with an excerpt of its own knows it has more");

// A post with no excerpt and no body has no more.
ok(
  !postExcerptParts({ content: "" }).hasMore,
  "an empty post has nothing more to read"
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

  // The listing pages — the blog home and its pagination — are the ones
  // that were 284 KB and 2.2 MB. They must stay small.
  const listings = pages.filter(
    (p) =>
      p === join(blogOut, "index.html") ||
      /\/page\/\d+\/index\.html$/.test(p)
  );
  ok(listings.length > 0, `the blog has listing pages (${listings.length})`);

  let heavy = 0;
  for (const path of listings) {
    const size = statSync(path).size;
    if (size > 120 * 1024) {
      heavy++;
      console.log(
        `  FAIL ${path.slice(blogOut.length)} is ${Math.round(size / 1024)} KB — a listing page must not carry whole posts`
      );
    }
  }
  ok(
    heavy === 0,
    `every listing page stays under 120 KB (largest ${Math.round(
      Math.max(...listings.map((p) => statSync(p).size)) / 1024
    )} KB)`
  );

  // A listing page shows an excerpt and a \"Read More\" link; the post
  // page shows the whole body, with the anchor the link points at.
  const home = readFileSync(join(blogOut, "index.html"), "utf8");
  ok(
    home.includes("article-more-link"),
    "a listing page links to the rest of the post"
  );
  ok(
    /href="\/blog\/[^"]+\/#more"/.test(home),
    "the \"Read More\" link points at the \"more\" anchor of the post"
  );

  const postPages = pages.filter((p) =>
    /\/\d{4}\/\d{2}\/\d{2}\/[^/]+\/index\.html$/.test(p)
  );
  ok(postPages.length > 0, `the blog has post pages (${postPages.length})`);

  let noAnchor = 0;
  for (const path of postPages) {
    const html = readFileSync(path, "utf8");
    if (!html.includes(MORE_ANCHOR)) {
      noAnchor++;
      console.log(
        `  FAIL ${path.slice(blogOut.length)} has no "more" anchor — the "Read More" link would land at the top of the post`
      );
    }
  }
  ok(
    noAnchor === 0,
    `every post page carries the "more" anchor (${postPages.length} posts)`
  );

  // A post page carries the whole body: it must be much longer than the
  // excerpt its listing page shows.
  const sample = postPages.find((p) => p.includes("2026/12/12"));
  if (sample) {
    const postHtml = readFileSync(sample, "utf8");
    const body = postHtml.slice(
      postHtml.indexOf('class="e-content article-entry"'),
      postHtml.indexOf("</article>")
    );
    ok(
      body.length > 2000,
      `a post page carries the whole body (${body.length} characters)`
    );
  } else {
    ok(false, "the sample post page was found");
  }
}

if (failures > 0) {
  console.error(`\n${failures} blog excerpt check(s) failed`);
  process.exit(1);
}
console.log("\nall blog excerpt checks passed");
