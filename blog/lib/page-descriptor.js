'use strict';
/**
 * What kind of page is this?
 *
 * The title and the description of a page have to agree on what the
 * page IS: a page that is called "Tag: adb" in its <title> and
 * described as an archive in its meta description is describing two
 * different pages. So the descriptor is derived once, here, and both
 * use it.
 *
 * The order matters: a post also carries tags and a category, and the
 * tag index page carries the whole collection of tags, so the most
 * specific marker wins.
 *
 * Pure function on purpose: blog/scripts/page-title.js and
 * blog/scripts/page-description.js both use it.
 */

/**
 * @param {object} locals The render locals.
 * @returns {{kind: string, title?: string, tag?: string,
 *   category?: string, year?: number|string, month?: number|string,
 *   page?: number}} What the page is.
 */
function describe(locals) {
  const page = (locals && locals.page) || {};
  const descriptor = {};

  if (page.__post) {
    descriptor.kind = 'post';
    descriptor.title = page.title || '';
  } else if (page.archive) {
    descriptor.kind = 'archive';
    if (page.year) descriptor.year = page.year;
    if (page.month) descriptor.month = page.month;
  } else if (page.tag) {
    descriptor.kind = 'tag';
    descriptor.tag = page.tag;
  } else if (page.category) {
    descriptor.kind = 'category';
    descriptor.category = page.category;
  } else if (page.tags) {
    // The tag index page (/blog/tags/) lists every tag: it carries the
    // whole collection, not one tag of its own.
    descriptor.kind = 'tag-index';
  } else {
    // The blog home page and its pagination.
    descriptor.kind = 'index';
  }

  // Every paginated listing carries the page it is on. hexo-pagination
  // sets it for the tag, category and archive listings, and
  // blog/scripts/index-generator.js sets it for the blog home.
  const current = Number(page.current) || 1;
  if (current > 1) descriptor.page = current;

  return descriptor;
}

module.exports = { describe };
