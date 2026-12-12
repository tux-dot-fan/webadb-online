'use strict';
/**
 * The excerpt of a post, as the theme needs it.
 *
 * Not one of the blog's 57 posts carries a `<!-- more -->` marker or an
 * `excerpt` in its front matter, so hexo's own excerpt filter left
 * `post.excerpt` empty. landscape renders `post.content` — the WHOLE
 * body of the post — whenever the excerpt is empty, so every listing
 * page carried all ten of its posts in full: the blog home page weighed
 * 284 KB and the last pagination page 2.2 MB.
 *
 * The excerpt is built here instead, from the post's rendered content,
 * at render time:
 *
 *   • a listing page shows the excerpt and a "Read More" link;
 *   • a post page shows the whole body, with the same
 *     `<span id="more"></span>` anchor in it that hexo drops in for a
 *     `<!-- more -->` marker — so the link lands on the spot where the
 *     reader stopped reading.
 *
 * It is derived at render time rather than in an `after_post_render`
 * filter on purpose: hexo caches the rendered post in blog/db.json and
 * only re-renders a post whose source changed, so a filter would keep
 * serving the excerpts of the build in which it was written. A helper
 * runs on every build, over the current content.
 *
 * The pure function lives in blog/lib/post-excerpt.js and is tested by
 * lib/blog-excerpt.test.ts.
 */
const path = require('path');
const {
  postExcerptParts,
  htmlToText,
} = require(path.join(hexo.base_dir, 'lib', 'post-excerpt.js'));

hexo.extend.helper.register('post_parts', function (post) {
  const parts = postExcerptParts(post);

  return {
    // The listing page's version: the first ~260 visible characters.
    excerpt: parts.excerpt,
    // The post page's version: the whole body, with the "more" anchor
    // dropped in where the excerpt stops.
    content: parts.content,
    // Whether there is anything more to read — the "Read More" link
    // only makes sense when there is.
    hasMore: parts.hasMore,
    // The excerpt in words, for the meta description.
    text: htmlToText(parts.excerpt),
  };
});
