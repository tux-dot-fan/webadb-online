'use strict';
/**
 * The <title> of every blog page.
 *
 * The blog home page, its pagination pages, the tag pages, the archive
 * pages and the posts all used to derive their title from the same
 * three theme helpers — is_archive(), is_category(), is_tag() — so
 * every listing page that was not the *first* of its kind shipped the
 * title of the first one: /blog/page/2/ claimed to be /blog/,
 * /blog/tags/adb/page/2/ claimed to be /blog/tags/adb/ and
 * /blog/archives/2026/11/page/3/ claimed to be /blog/archives/2026/11/.
 * 38 of the blog's 197 pages shipped 11 titles between them, and the
 * tag index page (/blog/tags/) claimed the blog home page's title as
 * well.
 *
 * The title is built here from one descriptor per page, so that every
 * page names itself:
 *
 *   /blog/                    webadb.online blog
 *   /blog/page/2/             Page 2 | webadb.online blog
 *   /blog/tags/               Tags | webadb.online blog
 *   /blog/tags/adb/           Tag: adb | webadb.online blog
 *   /blog/tags/adb/page/2/    Tag: adb - Page 2 | webadb.online blog
 *   /blog/archives/           Archives | webadb.online blog
 *   /blog/archives/page/2/    Archives - Page 2 | webadb.online blog
 *   /blog/archives/2026/      Archives: 2026 | webadb.online blog
 *   /blog/archives/2026/09/   Archives: 2026/09 | webadb.online blog
 *   /blog/2026/12/09/slug/    The post title | webadb.online blog
 *
 * The label is a list of segments rather than a finished string: a
 * segment is either a literal ({text}) or a translation ({key, args}).
 * The build renders the segments with hexo's __() to produce the
 * English title that crawlers read, and hands the very same segments
 * to the browser in the data-i18n-title-spec attribute of the <title>,
 * so the runtime script (themes/landscape/source/js/i18n.js) can
 * rebuild the title in the visitor's own language.
 *
 * The keys are the theme's own (themes/landscape/languages/*.yml):
 * archive_a ("Archives"), archive_b ("Archives: %s"), category, tag,
 * tags and page ("Page %d"). They are the keys the runtime dictionary
 * carries too, so the browser translates the same segments the build
 * rendered.
 *
 * Pure function on purpose: blog/scripts/page-title.js wraps it in a
 * Hexo helper and lib/blog-titles.test.ts tests it directly.
 */

// The theme's own keys (themes/landscape/languages/*.yml).
const ARCHIVE = 'archive_a'; // "Archives"
const ARCHIVE_B = 'archive_b'; // "Archives: %s"
const CATEGORY = 'category'; // "Category"
const TAG = 'tag'; // "Tag"
const TAGS = 'tags'; // "Tags"
const PAGE = 'page'; // "Page %d"

/** "9" -> "09": the archive URLs pad the month, so the title must too. */
function pad2(value) {
  const text = String(value);
  return text.length < 2 ? '0' + text : text;
}

/**
 * @param {object} descriptor What kind of page this is.
 * @param {string} descriptor.kind One of "post", "index", "archive",
 *   "category", "tag", "tag-index".
 * @param {string} [descriptor.title] The post's own title.
 * @param {number|string} [descriptor.year] Archive year.
 * @param {number|string} [descriptor.month] Archive month (1-12).
 * @param {string} [descriptor.category] The category's name.
 * @param {string} [descriptor.tag] The tag's name.
 * @param {number} [descriptor.page] Which page of the listing this is
 *   (1 is the first).
 * @param {object} options
 * @param {string} options.siteTitle The site title, appended to the
 *   label.
 * @param {function(string, ...*): string} options.translate Renders a
 *   key with its arguments, e.g. hexo's __().
 * @returns {{label: string, title: string, segments: object[],
 *   spec: object|null}}
 */
function pageTitle(descriptor, options) {
  const desc = descriptor || {};
  const opts = options || {};
  const siteTitle = opts.siteTitle || '';
  const translate =
    typeof opts.translate === 'function' ? opts.translate : (key) => key;
  const segments = [];

  switch (desc.kind) {
    case 'post':
      // A post's title is its own — it is the one page whose title is
      // never a label for a listing.
      segments.push({ text: String(desc.title || '') });
      break;

    case 'archive': {
      if (desc.year) {
        // The month in the URL is padded ("/2026/09/"), so the title is
        // padded too — "Archives: 2026/9" pointed at a different URL
        // than it claimed.
        const suffix = desc.month
          ? desc.year + '/' + pad2(desc.month)
          : String(desc.year);
        segments.push({ key: ARCHIVE_B, args: [suffix] });
      } else {
        segments.push({ key: ARCHIVE });
      }
      break;
    }

    case 'category':
      segments.push({ key: CATEGORY });
      segments.push({ text: ': ' + String(desc.category || '') });
      break;

    case 'tag':
      segments.push({ key: TAG });
      segments.push({ text: ': ' + String(desc.tag || '') });
      break;

    case 'tag-index':
      // The page that lists every tag. It is not a post, an archive or
      // a tag page, and it used to take the blog home page's title.
      segments.push({ key: TAGS });
      break;

    default:
      // The blog home page: it has no label of its own, the site title
      // is enough.
      break;
  }

  const pageNumber = Number(desc.page) || 0;
  if (pageNumber > 1) {
    // Every page but the first of a listing says which one it is.
    if (segments.length) segments.push({ text: ' - ' });
    segments.push({ key: PAGE, args: [pageNumber] });
  }

  const label = segments
    .map((segment) =>
      typeof segment.text === 'string'
        ? segment.text
        : translate(segment.key, ...(segment.args || []))
    )
    .join('');

  return {
    label,
    title: label ? label + ' | ' + siteTitle : siteTitle,
    segments,
    // Only a page with something to translate carries a spec: the
    // runtime rebuilds the title from it. A post's title is content,
    // not chrome, so it never needs one.
    spec: segments.some((segment) => typeof segment.key === 'string')
      ? { segments, site: siteTitle }
      : null,
  };
}

module.exports = { pageTitle };
