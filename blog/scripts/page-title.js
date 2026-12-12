'use strict';
/**
 * The <title> of every blog page.
 *
 * The listing pages that are not the first of their kind used to ship
 * the title of the first one — /blog/page/2/ claimed to be /blog/,
 * /blog/tags/adb/page/2/ claimed to be /blog/tags/adb/ — and the tag
 * index page claimed the blog home page's title. 38 of the blog's 197
 * pages shipped 11 titles between them.
 *
 * This helper wraps the pure function in blog/lib/page-title.js, which
 * derives the label, the title and the translation segments from a
 * descriptor of the page. The descriptor is derived here, from the
 * page's own data: hexo tags each route with what it is (__post,
 * archive, tag, category, __index), so no guessing is needed.
 *
 * The translation function is hexo's __() — the one that renders the
 * theme's keys with their arguments ("Page %d"). The template passes it
 * in, because that is the same function the template itself uses, and
 * the browser script renders the very same segments from the runtime
 * dictionary.
 */
const path = require('path');
const { pageTitle } = require(
  path.join(hexo.base_dir, 'lib', 'page-title.js')
);

/**
 * What kind of page is this?
 *
 * The order matters: a post also carries tags and a category, and the
 * tag index page carries the whole collection of tags, so the most
 * specific marker wins.
 *
 * @param {object} locals The render locals.
 * @returns {object} A descriptor for blog/lib/page-title.js.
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

hexo.extend.helper.register('page_title', function (translate) {
  const locals = this || {};
  const config = locals.config || hexo.config;
  const t =
    typeof translate === 'function'
      ? translate
      : typeof locals.__ === 'function'
        ? locals.__
        : (key) => key;

  const result = pageTitle(describe(locals), {
    siteTitle: config.title,
    translate: t,
  });

  // The spec travels to the browser as JSON in a data attribute, so the
  // runtime can rebuild the title in the visitor's language. A page
  // with nothing to translate has no spec at all.
  const spec = result.spec ? JSON.stringify(result.spec) : '';

  return {
    label: result.label,
    // The <title> and the social cards use different separators, the
    // way they always did — only the label itself changed.
    title: result.title,
    ogTitle: result.label ? result.label + ' · ' + config.title : config.title,
    spec,
    // The attribute value is escaped for the HTML parser: `&`, `<` and
    // `>` become entities and an apostrophe becomes `&#39;`, so a tag
    // name can never inject markup — and `&` is escaped FIRST, so a
    // name that looks like an entity ("&#39;") is not decoded into one.
    // The double quotes stay literal: the attribute is single-quoted.
    specAttr: escapeAttribute(spec),
  };
});

/**
 * Escape a value for an HTML attribute value.
 *
 * The browser decodes these entities again when it reads the attribute,
 * so the runtime still sees the exact JSON.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeAttribute(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&#39;');
}
