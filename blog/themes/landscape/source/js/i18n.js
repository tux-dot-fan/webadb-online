/*!
 * Runtime language switching for the blog.
 *
 * The blog ships a single static tree in English (that is what crawlers
 * index) and swaps the chrome into the user's language in the browser —
 * the same trade-off the main app makes in lib/i18n/locales.ts.
 *
 * How it works:
 *
 *   • _partial/after-footer.ejs inlines the dictionary (window.__WEBADB_I18N__)
 *     and the locale registry (window.__WEBADB_LOCALES__).
 *   • Every piece of translatable chrome in the theme templates carries a
 *     `data-i18n="<key>"` marker (text) or `data-i18n-<attr>="<key>"`
 *     (an attribute, e.g. title or placeholder).
 *   • This script resolves the locale, writes the translated text into
 *     those elements, and persists the choice under "webadb.online:locale"
 *     — the very same key the main app uses, so the two halves of
 *     webadb.online always agree (and a tab of one follows a change in
 *     the other).
 *
 * The locale is resolved the same way as in lib/i18n/store.ts:
 * an explicit ?lang= wins, then the stored choice, then the browser's
 * preference list, then English.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "webadb.online:locale";
  var DEFAULT_LOCALE = "en";
  var LOCALES = window.__WEBADB_LOCALES__ || [];
  var DICT = window.__WEBADB_I18N__ || {};

  /* Attributes that may carry a translation marker. */
  var ATTR_KEYS = ["title", "placeholder", "aria-label"];

  /* ------------------------------------------------------------------ */
  /* Locale-aware /tools/ links                                          */
  /* ------------------------------------------------------------------ */

  /* The tools section keeps one URL per locale, because its language
     lives in the URL rather than in a client-side store. The blog's
     nav links to it with an absolute English URL (url_for() would
     otherwise prefix the blog's /blog/ root), so the href has to be
     rewritten here: /tools/<page> becomes /tools/<locale>/<page> for
     every locale but English.

     The rewrite is IDEMPOTENT: it strips whatever locale segment is
     already there before inserting the new one. Switching ja -> zh-CN
     would otherwise produce /tools/zh-CN/ja/<page>, because the href
     it starts from is the one the previous switch wrote, not the
     original English URL.

     Scoped to the two navs on purpose — a post body that happens to
     mention a /tools/ path must not be rewritten. */
  function applyToolsLinks(locale) {
    var nodes = document.querySelectorAll(
      '#main-nav a[href*="/tools/"], #mobile-nav a[href*="/tools/"]'
    );
    var ids = localeIds();
    for (var i = 0; i < nodes.length; i++) {
      var href = nodes[i].getAttribute("href") || "";
      var at = href.indexOf("/tools/");
      if (at < 0) continue;
      var head = href.slice(0, at + "/tools/".length);
      var tail = href.slice(at + "/tools/".length);
      /* Drop a leading locale segment, whatever it currently is. */
      for (var j = 0; j < ids.length; j++) {
        if (tail.indexOf(ids[j] + "/") === 0) {
          tail = tail.slice(ids[j].length + 1);
          break;
        }
      }
      nodes[i].setAttribute(
        "href",
        head + (locale === DEFAULT_LOCALE ? "" : locale + "/") + tail
      );
    }
  }

  /* ------------------------------------------------------------------ */
  /* Locale resolution                                                    */
  /* ------------------------------------------------------------------ */

  function localeIds() {
    var ids = [];
    for (var i = 0; i < LOCALES.length; i++) ids.push(LOCALES[i].id);
    if (!ids.length) ids = [DEFAULT_LOCALE];
    return ids;
  }

  /** Match an arbitrary string against the known ids, leniently. */
  function matchLocale(value) {
    if (!value) return null;
    var wanted = String(value).trim().toLowerCase();
    if (!wanted) return null;
    var ids = localeIds();
    var i;
    for (i = 0; i < ids.length; i++) {
      if (ids[i].toLowerCase() === wanted) return ids[i];
    }
    /* "zh" matches "zh-CN"; "zh-cn" matches "zh-CN". */
    for (i = 0; i < ids.length; i++) {
      if (ids[i].toLowerCase().split("-")[0] === wanted.split("-")[0]) return ids[i];
    }
    return null;
  }

  function readStoredLocale() {
    try {
      return matchLocale(window.localStorage.getItem(STORAGE_KEY));
    } catch (err) {
      return null;
    }
  }

  function writeStoredLocale(locale) {
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch (err) {
      /* private mode — the locale still applies for this page view */
    }
  }

  function queryLocale() {
    try {
      var match = /[?&]lang=([^&#]*)/.exec(window.location.search);
      if (!match) return null;
      return matchLocale(decodeURIComponent(match[1]));
    } catch (err) {
      return null;
    }
  }

  function browserLocale() {
    try {
      var prefs =
        navigator.languages && navigator.languages.length
          ? navigator.languages
          : [navigator.language];
      for (var i = 0; i < prefs.length; i++) {
        var found = matchLocale(prefs[i]);
        if (found) return found;
      }
    } catch (err) {
      /* no navigator — fall through to the default */
    }
    return null;
  }

  function resolveLocale() {
    return queryLocale() || readStoredLocale() || browserLocale() || DEFAULT_LOCALE;
  }

  /* ------------------------------------------------------------------ */
  /* Translation                                                          */
  /* ------------------------------------------------------------------ */

  function translate(locale, key) {
    var table = DICT[locale];
    if (table && typeof table[key] === "string") return table[key];
    var en = DICT[DEFAULT_LOCALE];
    if (en && typeof en[key] === "string") return en[key];
    return key;
  }

  function applyText(locale) {
    var nodes = document.querySelectorAll("[data-i18n]");
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute("data-i18n");
      nodes[i].textContent = translate(locale, key);
    }
  }

  function applyAttributes(locale) {
    for (var a = 0; a < ATTR_KEYS.length; a++) {
      var attr = ATTR_KEYS[a];
      var nodes = document.querySelectorAll("[data-i18n-" + attr + "]");
      for (var i = 0; i < nodes.length; i++) {
        var key = nodes[i].getAttribute("data-i18n-" + attr);
        nodes[i].setAttribute(attr, translate(locale, key));
      }
    }
  }

  /**
   * Month/day dates are rendered by Hexo in English ("Dec 9"). The
   * <time> element carries the machine-readable value, so the date can be
   * reformatted for the active locale.
   */
  function applyDates(locale) {
    if (typeof Intl === "undefined" || !Intl.DateTimeFormat) return;
    var nodes = document.querySelectorAll("[data-i18n-date='short']");
    for (var i = 0; i < nodes.length; i++) {
      var iso = nodes[i].getAttribute("datetime");
      if (!iso) continue;
      var when = new Date(iso);
      if (isNaN(when.getTime())) continue;
      try {
        nodes[i].textContent = new Intl.DateTimeFormat(locale, {
          month: "short",
          day: "numeric",
          timeZone: "UTC"
        }).format(when);
      } catch (err) {
        /* leave the English date alone */
      }
    }
  }

  /**
   * The sidebar archive list is rendered by Hexo with English month
   * names ("December 2026"). The year and month are in the link, so the
   * label can be rebuilt for the active locale.
   */
  function applyArchives(locale) {
    if (typeof Intl === "undefined" || !Intl.DateTimeFormat) return;
    var widgets = document.querySelectorAll("[data-i18n-archives]");
    for (var w = 0; w < widgets.length; w++) {
      var links = widgets[w].querySelectorAll("a");
      for (var i = 0; i < links.length; i++) {
        var href = links[i].getAttribute("href") || "";
        var match = /(\d{4})\/(\d{2})\/?$/.exec(href);
        if (!match) continue;
        var when = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
        try {
          links[i].textContent = new Intl.DateTimeFormat(locale, {
            year: "numeric",
            month: "long",
            timeZone: "UTC"
          }).format(when);
        } catch (err) {
          /* leave the English month alone */
        }
      }
    }
  }

  /**
   * Minimal %s / %d substitution — the dictionary keeps the format
   * placeholders, because the theme's own strings are format strings
   * ("Page %d", "Archives: %s") and hexo-i18n renders them with
   * vsprintf at build time. The browser has to do the same.
   */
  function format(template, args) {
    var i = 0;
    return String(template).replace(/%[sd]/g, function (m) {
      return i < args.length ? String(args[i++]) : m;
    });
  }

  /**
   * The page title is rebuilt from the JSON spec the build put on the
   * <title> element (data-i18n-title-spec): a list of segments, each
   * either a literal ({text}) or a translated word plus its arguments
   * ({key, args}), and the site title.
   *
   * A page whose label holds no translated word (a post, the blog home)
   * ships NO spec, so its title is left exactly as the build rendered
   * it.
   */
  function applyTitle(locale) {
    var title = document.querySelector("title[data-i18n-title-spec]");
    if (!title) return;
    var raw = title.getAttribute("data-i18n-title-spec");
    if (!raw) return;
    var spec;
    try { spec = JSON.parse(raw); } catch (err) { return; }
    if (!spec || !spec.segments) return;

    var label = "";
    for (var i = 0; i < spec.segments.length; i++) {
      var part = spec.segments[i];
      if (typeof part.text === "string") { label += part.text; continue; }
      if (!part.key) continue;
      label += format(translate(locale, part.key), part.args || []);
    }
    var site = spec.site || "";
    title.textContent = label ? label + " | " + site : site;
  }

  /* ------------------------------------------------------------------ */
  /* The language menu                                                    */
  /* ------------------------------------------------------------------ */

  var switcher = {
    root: null,
    button: null,
    menu: null,
    current: null
  };

  function nativeName(locale) {
    for (var i = 0; i < LOCALES.length; i++) {
      if (LOCALES[i].id === locale) return LOCALES[i].native || locale;
    }
    return locale;
  }

  function buildMenu(locale) {
    if (!switcher.menu) return;
    while (switcher.menu.firstChild) switcher.menu.removeChild(switcher.menu.firstChild);

    for (var i = 0; i < LOCALES.length; i++) {
      var entry = LOCALES[i];
      var item = document.createElement("li");
      item.setAttribute("role", "none");

      var button = document.createElement("button");
      button.type = "button";
      button.setAttribute("role", "menuitemradio");
      button.setAttribute("aria-checked", entry.id === locale ? "true" : "false");
      button.className = entry.id === locale ? "blog-lang-item is-active" : "blog-lang-item";

      var native = document.createElement("span");
      native.className = "blog-lang-native";
      native.textContent = entry.native || entry.id;
      button.appendChild(native);

      var label = document.createElement("span");
      label.className = "blog-lang-label";
      label.textContent = entry.label || entry.id;
      button.appendChild(label);

      if (entry.id === locale) {
        var check = document.createElement("span");
        check.className = "blog-lang-check";
        check.setAttribute("aria-hidden", "true");
        check.textContent = "✓";
        button.appendChild(check);
      }

      button.setAttribute("data-locale", entry.id);
      button.addEventListener("click", function (event) {
        event.preventDefault();
        // Read the locale off the clicked button rather than closing over
        // the loop variable: `var` is function-scoped here, so a closure
        // over `entry` would see the *last* iteration for every item.
        chooseLocale(event.currentTarget.getAttribute("data-locale"));
      });

      item.appendChild(button);
      switcher.menu.appendChild(item);
    }
  }

  /**
   * The menu is `position: fixed` so it is never clipped by the header's
   * `overflow: hidden`; place it under the button ourselves.
   */
  function positionMenu() {
    if (!switcher.menu || !switcher.button) return;
    if (switcher.menu.hidden) return;
    var rect = switcher.button.getBoundingClientRect();
    var width = switcher.menu.offsetWidth;
    var left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    switcher.menu.style.left = left + "px";
    switcher.menu.style.top = rect.bottom + 6 + "px";
  }

  function setMenuOpen(open) {
    if (!switcher.menu || !switcher.button) return;
    switcher.menu.hidden = !open;
    switcher.button.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      positionMenu();
      document.addEventListener("mousedown", onOutsideClick, true);
      document.addEventListener("keydown", onKeyDown, true);
      window.addEventListener("resize", positionMenu);
      window.addEventListener("scroll", positionMenu, true);
    } else {
      document.removeEventListener("mousedown", onOutsideClick, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", positionMenu);
      window.removeEventListener("scroll", positionMenu, true);
    }
  }

  function onOutsideClick(event) {
    if (switcher.root && !switcher.root.contains(event.target)) setMenuOpen(false);
  }

  function onKeyDown(event) {
    if (event.key === "Escape") {
      setMenuOpen(false);
      if (switcher.button) switcher.button.focus();
    }
  }

  function updateSwitcher(locale) {
    if (switcher.current) switcher.current.textContent = nativeName(locale);
    if (switcher.button) {
      switcher.button.setAttribute("aria-label", translate(locale, "Language"));
      switcher.button.setAttribute("title", translate(locale, "Language"));
    }
    buildMenu(locale);
  }

  /* ------------------------------------------------------------------ */
  /* Applying a locale                                                    */
  /* ------------------------------------------------------------------ */

  function applyLocale(locale) {
    if (!locale) return;
    document.documentElement.setAttribute("lang", locale);
    document.documentElement.setAttribute("data-locale", locale);
    applyText(locale);
    applyAttributes(locale);
    applyDates(locale);
    applyArchives(locale);
    applyTitle(locale);
    applyToolsLinks(locale);
    updateSwitcher(locale);
  }

  /** Make the current view shareable, like the main app does. */
  function syncLocaleToUrl(locale) {
    try {
      var url = new URL(window.location.href);
      if (locale === DEFAULT_LOCALE) url.searchParams.delete("lang");
      else url.searchParams.set("lang", locale);
      window.history.replaceState(null, "", url.toString());
    } catch (err) {
      /* history API unavailable — the locale still applies */
    }
  }

  function chooseLocale(locale) {
    if (!locale) return;
    writeStoredLocale(locale);
    syncLocaleToUrl(locale);
    applyLocale(locale);
    setMenuOpen(false);
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                 */
  /* ------------------------------------------------------------------ */

  function init() {
    switcher.root = document.getElementById("blog-lang");
    if (switcher.root) {
      switcher.button = switcher.root.querySelector(".blog-lang-button");
      switcher.menu = switcher.root.querySelector(".blog-lang-menu");
      switcher.current = switcher.root.querySelector(".blog-lang-current");
      if (switcher.button) {
        switcher.button.addEventListener("click", function (event) {
          event.preventDefault();
          setMenuOpen(switcher.menu.hidden);
        });
      }
    }

    var fromQuery = queryLocale();
    var locale = resolveLocale();
    applyLocale(locale);
    /* An explicit ?lang= is a deliberate choice; a merely detected one
       is not, so it does not freeze the language forever. */
    if (fromQuery) writeStoredLocale(fromQuery);

    /* Another tab (or the main app) changed the language. */
    window.addEventListener("storage", function (event) {
      if (event.key !== STORAGE_KEY) return;
      var next = matchLocale(event.newValue);
      if (next) applyLocale(next);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
