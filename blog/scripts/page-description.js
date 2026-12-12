'use strict';
/**
 * The description of every blog page.
 *
 * Every one of the blog's 197 pages used to ship the same
 * `og:description` — the site-wide string from _config.yml — and no
 * page shipped a `<meta name="description">` at all. A crawler saw 197
 * pages that all claim to be the same document, described by the same
 * sentence.
 *
 * The description is built here from the same descriptor the <title>
 * uses (blog/lib/page-descriptor.js), so the two never disagree about
 * what a page is:
 *
 *   a post            its own excerpt, in words
 *   the blog home     the site's own description
 *   a listing page    what the listing is, and which page of it
 *
 * The pure function lives in blog/lib/page-description.js and is tested
 * by lib/blog-descriptions.test.ts.
 */
const path = require('path');
const { describe } = require(path.join(hexo.base_dir, 'lib', 'page-descriptor.js'));
const {
  pageDescription,
} = require(path.join(hexo.base_dir, 'lib', 'page-description.js'));
const {
  postExcerptParts,
  htmlToText,
} = require(path.join(hexo.base_dir, 'lib', 'post-excerpt.js'));

hexo.extend.helper.register('page_description', function () {
  const locals = this || {};
  const config = locals.config || hexo.config;
  const page = locals.page || {};
  const descriptor = describe(locals);

  // A post that says what it is about in its front matter keeps that.
  if (page.description) return String(page.description);

  if (descriptor.kind === 'post') {
    // A post describes itself with its own words.
    const parts = postExcerptParts(page);
    descriptor.excerpt = htmlToText(parts.excerpt);
  }

  return pageDescription(descriptor, {
    siteTitle: config.title,
    siteDescription: config.description,
    subtitle: config.subtitle,
  });
});
