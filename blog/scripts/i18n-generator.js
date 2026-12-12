'use strict';
/**
 * Runtime i18n for the blog.
 *
 * The blog is a static Hexo site served from the same origin as the
 * Next.js app (webadb.online/blog), and both are one build per deploy.
 * So the blog cannot ship three pre-rendered trees; it ships one tree
 * (English, which is what crawlers index) and switches the chrome in
 * the browser, exactly like the main app does (lib/i18n/locales.ts).
 *
 * This script builds the dictionary the browser script consumes:
 *
 *   • the vendored landscape theme's own language files
 *     (themes/landscape/languages/{en,zh-CN,ja}.yml) — theme chrome
 *     such as "Categories", "Prev", "Powered by";
 *   • the blog's own files (locales/{en,zh-CN,ja}.yml) — strings the
 *     theme does not know about, such as the "Use webadb now" link.
 *
 * Two key namespaces live in one flat table, and they never collide:
 * the theme's keys are lowercase ids (categories, archive_a, prev),
 * the blog's keys are the English source text (Home, Archives).
 *
 * Helpers registered here:
 *
 *   blog_i18n_dict()     — the whole dictionary as a JSON string, inlined
 *                           into every page by _partial/after-footer.ejs.
 *   blog_locales_json()  — the locale registry (id / label / native) as a
 *                           JSON string, inlined the same way. The blog
 *                           keeps its own copy of the registry in
 *                           locales/locales.json; lib/blog-locales.test.ts
 *                           fails the build when the two drift apart.
 */
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const LOCALES = ['en', 'zh-CN', 'ja'];

function readYaml(file) {
  try {
    const data = yaml.load(fs.readFileSync(file, 'utf8'));
    // Some theme language files are aliases of others and hold the
    // *name* of a file rather than a mapping; those are not dictionaries.
    return data && typeof data === 'object' ? data : {};
  } catch (err) {
    return {};
  }
}

function readJson(file) {
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch (err) {
    return [];
  }
}

function buildDict() {
  const themeDir = path.join(
    hexo.base_dir,
    'themes',
    String(hexo.config.theme || 'landscape'),
    'languages'
  );
  const blogDir = path.join(hexo.base_dir, 'locales');

  const dict = {};
  for (const locale of LOCALES) {
    dict[locale] = Object.assign(
      {},
      readYaml(path.join(themeDir, `${locale}.yml`)),
      readYaml(path.join(blogDir, `${locale}.yml`))
    );
  }
  return dict;
}

const DICT = buildDict();
const REGISTRY = readJson(path.join(hexo.base_dir, 'locales', 'locales.json'));

/** Escape "<" so a translation can never terminate the inline script. */
function inlineJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

hexo.extend.helper.register('blog_i18n_dict', function () {
  return inlineJson(DICT);
});

hexo.extend.helper.register('blog_locales_json', function () {
  return inlineJson(REGISTRY);
});
