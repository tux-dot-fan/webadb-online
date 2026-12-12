'use strict';
/**
 * The excerpt of a post — the short version a listing page shows.
 *
 * Not one of the blog's 57 posts carries a `<!-- more -->` marker or an
 * `excerpt` in its front matter, so hexo's own excerpt filter left
 * `post.excerpt` empty. The theme falls back to `post.content` when the
 * excerpt is empty, which put every post's WHOLE body on the blog home
 * page and on each of its pagination pages: the home page weighed
 * 284 KB and the last pagination page 2.2 MB.
 *
 * So the excerpt is built here instead: the first ~260 visible
 * characters of the post, cut at a word boundary, with the HTML tags
 * that are still open at the cut closed, so the result is still valid
 * markup. A `<span id="more"></span>` anchor is dropped into the
 * content exactly where the excerpt stops — so the theme's "Read More"
 * link lands on the spot where the reader stopped reading, the same
 * way hexo does it for a `<!-- more -->` marker.
 *
 * The excerpt is derived from the post's rendered content every time a
 * page is rendered, not stored on the post: hexo caches the rendered
 * post in blog/db.json, and a stored excerpt would survive a change of
 * this very code.
 *
 * Pure function on purpose: blog/scripts/post-excerpt.js wires it into
 * the theme as a helper, and lib/blog-excerpt.test.ts tests it
 * directly.
 */

// The tags that never have a closing tag.
const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

// How many visible characters an excerpt holds.
const DEFAULT_LIMIT = 260;

// The anchor the theme's "Read More" link points at.
const MORE_ANCHOR = '<span id="more"></span>';

// A tag, a comment, a run of text, or a stray "<" that starts no tag
// (the markdown renderer escapes those in text, but a hand-written HTML
// post may contain them).
const TOKEN_RE = /<!--[\s\S]*?-->|<\/?[a-zA-Z][^>]*>|[^<]+|<+/g;

/**
 * Cut HTML down to `limit` visible characters.
 *
 * The cut is made at a word boundary inside the text, never inside a
 * tag, and every tag that is still open at the cut is closed — so the
 * result is a valid, self-contained piece of markup.
 *
 * @param {string} html The HTML to cut.
 * @param {number} limit How many visible characters to keep.
 * @returns {{html: string, cut: number, truncated: boolean}} The cut
 *   HTML, the offset the cut was made at (an index into `html`), and
 *   whether anything was cut at all.
 */
function truncateHtml(html, limit) {
  const source = String(html == null ? '' : html);

  // The tags that are open at the current point of the walk.
  const stack = [];
  // The cut candidate: the offset of the last whitespace seen, and the
  // tags that were open there. Taking a snapshot of the stack at the
  // whitespace (rather than at the limit) is what keeps the closers
  // honest: a tag that opens *after* the cut must not be closed by the
  // excerpt, because the excerpt does not contain it.
  let cut = -1;
  let cutStack = [];
  // How many characters of visible text were seen.
  let visible = 0;
  // The offset in `source` the current token starts at.
  let index = 0;

  TOKEN_RE.lastIndex = 0;
  let match;

  while ((match = TOKEN_RE.exec(source)) !== null) {
    const token = match[0];
    const start = index;
    index += token.length;

    if (token.startsWith('<!--')) {
      // A comment is markup, not text.
      continue;
    }

    if (token.startsWith('<')) {
      const closing = token.startsWith('</');
      const nameMatch = /^<\/?\s*([a-zA-Z][a-zA-Z0-9-]*)/.exec(token);
      const name = nameMatch ? nameMatch[1].toLowerCase() : '';
      const selfClosing = /\/>$/.test(token) || VOID_TAGS.has(name);

      if (!closing && !selfClosing && name) {
        stack.push(name);
      } else if (closing && name) {
        const at = stack.lastIndexOf(name);
        if (at !== -1) stack.splice(at, 1);
      }
      continue;
    }

    // A run of text.
    for (let i = 0; i < token.length; i++) {
      const ch = token[i];

      if (/\s/.test(ch) && start + i > 0) {
        // A word boundary: the next cut candidate.
        cut = start + i;
        cutStack = stack.slice();
      }

      visible++;

      if (visible >= limit) {
        if (cut === -1) {
          // A single word longer than the limit — cut where the word
          // ends rather than in the middle of it.
          cut = start + i + 1;
          cutStack = stack.slice();
        }
        return {
          html: closeHtml(source.slice(0, cut), cutStack),
          cut,
          truncated: true,
        };
      }
    }
  }

  // Nothing was cut: the whole post is shorter than the limit.
  return { html: source, cut: -1, truncated: false };
}

/**
 * Close the tags that are still open at the end of a fragment.
 *
 * @param {string} html The fragment.
 * @param {string[]} stack The tags that are open at its end.
 * @returns {string} The fragment with the open tags closed.
 */
function closeHtml(html, stack) {
  const closers = stack
    .slice()
    .reverse()
    .map((name) => '</' + name + '>')
    .join('');

  return html + '…' + closers;
}

/**
 * Build the excerpt of a post, and the content that goes with it.
 *
 * @param {string} html The rendered content of the post.
 * @param {{limit?: number}} [options] How many visible characters the
 *   excerpt holds. Defaults to 260.
 * @returns {{excerpt: string, content: string, more: string}|null} The
 *   excerpt, the content with the "more" anchor dropped in, and the
 *   part of the post that follows the excerpt. Null when the post has
 *   no content at all.
 */
function buildExcerpt(html, options) {
  const limit = (options && options.limit) || DEFAULT_LIMIT;
  const source = String(html == null ? '' : html);

  if (!source.trim()) return null;

  const result = truncateHtml(source, limit);

  if (!result.truncated) {
    // The whole post is shorter than the limit: show all of it, and
    // there is nothing for a "Read More" link to point at.
    return { excerpt: source, content: source, more: '' };
  }

  const content =
    source.slice(0, result.cut) + MORE_ANCHOR + source.slice(result.cut);

  return {
    excerpt: result.html,
    content,
    more: source.slice(result.cut),
  };
}

/**
 * The text of a piece of HTML — what a reader would read.
 *
 * @param {string} html
 * @returns {string}
 */
function htmlToText(html) {
  return String(html == null ? '' : html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The excerpt and the content of a post, as a listing page and as a
 * post page need them.
 *
 * A post that carries an excerpt of its own — in its front matter, or
 * split with a `<!-- more -->` marker — keeps it: hexo has already
 * cut the post and dropped the "more" anchor into the content. Only
 * the posts that say nothing get an excerpt built for them.
 *
 * @param {{excerpt?: string, content?: string, more?: string}} post
 *   The post document.
 * @param {{limit?: number}} [options]
 * @returns {{excerpt: string, content: string, hasMore: boolean}} The
 *   excerpt a listing page shows, the content a post page shows (with
 *   the "more" anchor dropped in), and whether there is anything more
 *   to read.
 */
function postExcerptParts(post, options) {
  const p = post || {};
  const content = String(p.content == null ? '' : p.content);

  if (p.excerpt) {
    // The author wrote an excerpt (or put a <!-- more --> marker in):
    // hexo has already cut the post and dropped the anchor in.
    return {
      excerpt: p.excerpt,
      content,
      hasMore: content.indexOf(MORE_ANCHOR) !== -1,
    };
  }

  const built = buildExcerpt(content, options);
  if (!built) return { excerpt: '', content, hasMore: false };

  return {
    excerpt: built.excerpt,
    content: built.content,
    hasMore: built.more !== '',
  };
}

module.exports = {
  buildExcerpt,
  truncateHtml,
  htmlToText,
  postExcerptParts,
  DEFAULT_LIMIT,
  MORE_ANCHOR,
};
