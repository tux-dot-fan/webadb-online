'use strict';
/**
 * The canonical URL of a blog page, derived from its route path.
 *
 * Hexo gives a post page an absolute URL of its own (`page.permalink`),
 * but the other pages — the index, its pagination, the tag pages, the
 * archive pages — are plain data objects with no permalink at all. The
 * theme used to fall back to `config.url + '/'` for those, so every
 * listing page in the blog claimed the same URL as the blog home page:
 * every tag page, every pagination page and every archive page shipped
 * an og:url (and a canonical link) pointing at /blog/.
 *
 * The route path is the one thing that is consistent across generators:
 * it is the path of the route relative to `public_dir` (which *is* the
 * /blog/ segment) and it always ends in "index.html", because that is
 * the file the route writes. Stripping that suffix leaves the
 * directory the page is served from, and `config.url` already carries
 * the /blog/ prefix:
 *
 *   index.html                  -> https://webadb.online/blog/
 *   page/2/index.html           -> https://webadb.online/blog/page/2/
 *   tags/adb/index.html         -> https://webadb.online/blog/tags/adb/
 *   archives/2026/index.html    -> https://webadb.online/blog/archives/2026/
 *   2026/12/09/slug/index.html  -> https://webadb.online/blog/2026/12/09/slug/
 *
 * The last one is exactly what hexo's permalink gives a post, so posts
 * and listings agree on the shape of a URL.
 *
 * Pure function on purpose: blog/scripts/canonical-url.js wraps it in a
 * Hexo helper and lib/blog-canonical.test.ts tests it directly.
 */

/**
 * @param {string} routePath Path of the route relative to public_dir,
 *   e.g. "page/2/index.html". May be empty or undefined.
 * @param {string} siteUrl Absolute base URL of the site, e.g.
 *   "https://webadb.online/blog".
 * @returns {string} The absolute URL of the page.
 */
function canonicalUrl(routePath, siteUrl) {
  const base = String(siteUrl || '').replace(/\/+$/, '');
  let path = String(routePath || '');
  // "page/2/index.html" -> "page/2/"
  path = path.replace(/index\.html$/, '');
  if (path && !path.endsWith('/')) path += '/';
  return base + '/' + path;
}

module.exports = { canonicalUrl };
