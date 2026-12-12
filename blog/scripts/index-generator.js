'use strict';
/**
 * Local generator: hexo 8 removed the built-in `index_generator`, so the
 * blog home page (post list) is no longer rendered automatically. We
 * restore the equivalent behaviour here.
 *
 * Lives in `blog/scripts/` which hexo auto-loads at boot. Hexo wraps
 * each script in `(async function(exports, require, module, __filename,
 * __dirname, hexo){...})`, so `hexo` is the live Hexo instance and we
 * call `hexo.extend.generator.register(...)` directly.
 *
 * What it does:
 *   • Reads `index_generator` from the merged site config (path,
 *     per_page, order_by). Falls back to hexo's documented defaults.
 *   • Walks `site.posts` in the requested order.
 *   • Paginates into `per_page`-sized chunks.
 *   • Emits one route per page under `index_generator.path`, each
 *     rendered through the `index` layout — which expects `page.posts`
 *     to be the paginated subset.
 *
 * Paths follow the convention of hexo's own generators (category, tag,
 * archive): `page.base` and `page.path` are *relative to the site
 * root*, not root-prefixed. The paginator helper feeds `page.base`
 * straight into `url_for()`, which prepends `config.root` itself — so
 * a root-prefixed base would come out as /blog/blog/.
 *
 * Verified against hexo@8.1.2 + hexo-theme-landscape@1.1.0 with
 * `root: /blog/`: the generator emits `../public/blog/index.html` for
 * page 1 and `../public/blog/page/2/index.html` for the rest.
 */
const { config } = hexo;
const cfg = Object.assign(
  { path: '', per_page: 10, order_by: '-date' },
  config.index_generator || {},
);

hexo.extend.generator.register('blog-index', function (locals) {
  // `locals.posts` is a warehouse Query, and its `sort()` does NOT
  // take a comparator: it takes a field spec ("-date"), which it
  // parses into {date: -1} and hands to the schema's own sort stack.
  // Passing a function here used to parse into `{}` — the comparator
  // was never called and the sort silently did nothing, so the blog
  // home page listed the posts in the order hexo had inserted them
  // (September 2026 first) instead of newest first. This is the same
  // call hexo-generator-archive makes.
  const all = locals.posts.sort(cfg.order_by);

  const perPage = Number(cfg.per_page) || 10;
  const total = all.length;
  const pages = Math.max(1, Math.ceil(total / perPage));

  const out = [];
  // `base` is relative to the site root, like the category and tag
  // generators use `category.path` / `tag.path`. url_for() prepends
  // config.root, so a root-prefixed base would render /blog/blog/.
  const basePath =
    cfg.path === ''
      ? ''
      : (cfg.path.startsWith('/') ? cfg.path : '/' + cfg.path).replace(/\/$/, '') + '/';

  for (let i = 0; i < pages; i++) {
    const slice = all.slice(i * perPage, (i + 1) * perPage);
    const urlPath = i === 0 ? basePath : basePath + 'page/' + (i + 1) + '/';
    const pageObj = {
      __index: true,
      posts: slice,
      base: basePath,
      current: i + 1,
      total: pages,
      prev: i > 0 ? i : '',
      next: i < pages - 1 ? i + 2 : '',
    };
    // The route path is relative to public_dir, which already *is* the
    // /blog/ segment — so it is just "index.html" for page 1 and
    // "page/<n>/index.html" for the rest.
    const relPath = (urlPath === '' ? 'index.html' : urlPath.replace(/^\//, '') + 'index.html');
    pageObj.path = urlPath;
    out.push({
      path: relPath,
      layout: ['index', 'post', 'page'],
      data: pageObj,
    });
  }
  return out;
});
