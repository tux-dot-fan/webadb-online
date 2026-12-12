'use strict';
/**
 * The description of every blog page.
 *
 * Every one of the blog's 197 pages used to ship the same
 * `og:description` — the site-wide string from _config.yml — and no
 * page shipped a `<meta name="description">` at all. A crawler then
 * saw 197 pages that all claim to be the same document, described by
 * the same sentence.
 *
 * Each page describes itself here:
 *
 *   a post            its own excerpt, in words
 *   the blog home     the site's own description
 *   a listing page    what the listing is, and which page of it
 *
 * The descriptor comes from blog/lib/page-descriptor.js — the same one
 * the <title> uses — so the two never disagree about what a page is.
 *
 * The description is composed so that its UNIQUE part comes FIRST and
 * the site's blurb last. A description is cut to a length crawlers
 * accept, and a cut that dropped the tail would collapse every page of
 * a paginated listing back into the same description — the very defect
 * this file exists to fix.
 *
 * Pure function on purpose: blog/scripts/page-description.js wires it
 * into the theme, and lib/blog-descriptions.test.ts tests it directly.
 */

// How long a description may be before it is cut.
const DEFAULT_MAX = 200;

/**
 * Collapse the whitespace of a piece of text and cut it at a word
 * boundary.
 *
 * @param {string} text
 * @param {number} [max] How many characters to keep. Defaults to 200.
 * @returns {string}
 */
function truncateText(text, max) {
  const clean = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  const limit = max || DEFAULT_MAX;

  if (clean.length <= limit) return clean;

  const cut = clean.slice(0, limit);
  const space = cut.lastIndexOf(' ');
  const head = space > limit * 0.5 ? cut.slice(0, space) : cut;

  return head.replace(/[\s,;:.!?-]+$/, '') + '…';
}

/**
 * "9" -> "09": the archive URLs pad the month, so the text does too.
 *
 * @param {number|string} value
 * @returns {string}
 */
function pad2(value) {
  const text = String(value);
  return text.length < 2 ? '0' + text : text;
}

/**
 * The description of a page.
 *
 * @param {object} descriptor What kind of page this is — from
 *   blog/lib/page-descriptor.js.
 * @param {object} options
 * @param {string} options.siteTitle The site's title.
 * @param {string} options.siteDescription The site's description.
 * @param {string} options.subtitle The site's subtitle.
 * @param {string} [descriptor.excerpt] The post's own excerpt, in
 *   words (a post describes itself with it).
 * @param {number} [options.max] How long the description may be.
 * @returns {string}
 */
function pageDescription(descriptor, options) {
  const desc = descriptor || {};
  const opts = options || {};
  const siteTitle = opts.siteTitle || '';
  const siteDescription = opts.siteDescription || '';
  const subtitle = opts.subtitle || '';
  const page = Number(desc.page) || 0;
  const max = opts.max || DEFAULT_MAX;

  // A post describes itself with its own words — there is nothing
  // unique about it that a listing description could add.
  if (desc.kind === 'post') {
    return truncateText(desc.excerpt || desc.title || siteDescription, max);
  }

  // The unique part of the description comes first, the site's blurb
  // last, so that cutting the tail can never collapse two different
  // pages into the same sentence.
  let head;

  switch (desc.kind) {
    case 'index':
      head =
        page > 1 ? 'Page ' + page + ' of the ' + siteTitle : siteDescription;
      break;

    case 'tag-index':
      head = 'Every tag in the ' + siteTitle;
      break;

    case 'tag':
      head =
        page > 1
          ? 'Page ' + page + ' of the “' + (desc.tag || '') + '” tag'
          : 'Posts tagged “' + (desc.tag || '') + '”';
      break;

    case 'category':
      head =
        page > 1
          ? 'Page ' +
            page +
            ' of the “' +
            (desc.category || '') +
            '” category'
          : 'Posts in the “' + (desc.category || '') + '” category';
      break;

    case 'archive':
      if (desc.year) {
        const period = desc.month
          ? desc.year + '/' + pad2(desc.month)
          : String(desc.year);
        head =
          page > 1
            ? 'Page ' + page + ' of the ' + period + ' archives'
            : 'Posts published in ' + period;
      } else {
        head =
          page > 1
            ? 'Page ' + page + ' of the archives'
            : 'Every post published on the ' + siteTitle;
      }
      break;

    default:
      head = siteDescription;
      break;
  }

  const tail = subtitle && subtitle !== head ? subtitle : '';
  const room = max - head.length - (tail ? 3 : 0);

  // The site's blurb is a bonus: it is added only when the whole of it
  // fits, so a cut never truncates a page's own name into something
  // another page could share.
  if (!tail || room <= 0 || tail.length > room) {
    return truncateText(head, max);
  }

  return head + ' — ' + tail;
}

module.exports = { pageDescription, truncateText, DEFAULT_MAX };
