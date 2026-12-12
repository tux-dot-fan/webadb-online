'use strict';
/**
 * Per-page canonical URLs for the blog.
 *
 * Hexo gives a post page an absolute URL of its own (`page.permalink`),
 * but the other pages — the index, its pagination, the tag pages, the
 * archive pages — are plain data objects with no permalink at all. The
 * theme used to fall back to `config.url + '/'` for those, so every
 * listing page in the blog claimed the same URL as the blog home page:
 * every tag page, every pagination page and every archive page shipped
 * an og:url (and a canonical link) pointing at /blog/.
 *
 * The route path is the one thing every generator agrees on: it is the
 * path of the route relative to `public_dir` (which *is* the /blog/
 * segment) and it always ends in "index.html", because that is the file
 * the route writes. Stripping that suffix leaves the directory the page
 * is served from, and `config.url` already carries the /blog/ prefix:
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
 * The helper is bound to the render locals by hexo, so `this.path` is
 * the route path and `this.config.url` the site base. The pure function
 * lives in blog/lib/canonical-url.js and is unit-tested by
 * lib/blog-canonical.test.ts.
 */
const path = require('path');
const { canonicalUrl } = require(
  path.join(hexo.base_dir, 'lib', 'canonical-url.js')
);

hexo.extend.helper.register('canonical_url', function () {
  const locals = this || {};
  const siteUrl = (locals.config && locals.config.url) || hexo.config.url;
  return canonicalUrl(locals.path || '', siteUrl);
});
