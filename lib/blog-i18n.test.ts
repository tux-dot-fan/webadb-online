// The blog's runtime language switcher must actually switch.
//
// js/i18n.js is plain ES5 with no build step and no test harness, so
// the one bug that bit us there — a `var` in a `for` loop closing over
// the wrong iteration, making every menu item select the *last* locale
// — shipped silently and only showed up in a browser.
//
// This test loads the real script into jsdom, builds the real menu, and
// clicks every item in turn. A closure bug cannot pass it.
//
// Run: npx tsx lib/blog-i18n.test.ts

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";

const root = join(__dirname, "..");
const script = readFileSync(
  join(root, "blog", "themes", "landscape", "source", "js", "i18n.js"),
  "utf8"
);

let failures = 0;

function ok(cond: boolean, name: string) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`);
  }
}

/** The DOM the switcher expects, mirroring _partial/header.ejs. */
const html = `<!doctype html><html><body>
  <nav id="main-nav">
    <a class="main-nav-link" data-i18n="Home">Home</a>
    <a class="main-nav-link" data-i18n="Archives">Archives</a>
  </nav>
  <div id="blog-lang" class="blog-lang">
    <button type="button" class="blog-lang-button" aria-haspopup="menu" aria-expanded="false">
      <span class="blog-lang-globe"></span>
      <span class="blog-lang-current">English</span>
    </button>
    <ul class="blog-lang-menu" role="menu" hidden></ul>
  </div>
</body></html>`;

const LOCALES = [
  { id: "en", label: "English", native: "English" },
  { id: "zh-CN", label: "Chinese (Simplified)", native: "简体中文" },
  { id: "ja", label: "Japanese", native: "日本語" },
];

const DICT: Record<string, Record<string, string>> = {
  en: { Home: "Home", Archives: "Archives", Language: "Language" },
  "zh-CN": { Home: "首页", Archives: "归档", Language: "语言" },
  ja: { Home: "ホーム", Archives: "アーカイブ", Language: "言語" },
};

function makeDom(url = "http://localhost/blog/"): JSDOM {
  const dom = new JSDOM(html, {
    url,
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const win = dom.window as unknown as Window & {
    __WEBADB_I18N__: unknown;
    __WEBADB_LOCALES__: unknown;
    eval(code: string): unknown;
  };
  win.__WEBADB_I18N__ = DICT;
  win.__WEBADB_LOCALES__ = LOCALES;
  win.eval(script);
  return dom;
}

console.log("blog language switcher");

{
  const dom = makeDom();
  const doc = dom.window.document;
  const win = dom.window;

  ok(
    doc.querySelectorAll(".blog-lang-menu .blog-lang-item").length === LOCALES.length,
    `the menu lists every locale (${LOCALES.length})`
  );

  // Clicking a menu item must select *that* item's locale.
  for (const locale of LOCALES) {
    const button = doc.querySelector(".blog-lang-button") as HTMLButtonElement;
    button.click();

    const menu = doc.querySelector(".blog-lang-menu") as HTMLElement;
    ok(!menu.hidden, `the menu opens for ${locale.id}`);

    const item = [...doc.querySelectorAll(".blog-lang-item")].find(
      (el) => (el as HTMLElement).dataset.locale === locale.id
    ) as HTMLButtonElement;
    ok(!!item, `${locale.id} has a menu item`);
    item.click();

    const current = doc.querySelector(".blog-lang-current") as HTMLElement;
    ok(
      current.textContent === locale.native,
      `${locale.id} becomes the current locale (${current.textContent})`
    );

    const nav = [...doc.querySelectorAll("#main-nav .main-nav-link")].map(
      (el) => el.textContent
    );
    ok(
      nav[0] === DICT[locale.id].Home && nav[1] === DICT[locale.id].Archives,
      `${locale.id} translates the nav (${nav.join(" / ")})`
    );

    ok(
      doc.documentElement.getAttribute("data-locale") === locale.id,
      `${locale.id} is recorded on the document`
    );
    ok(
      (menu as HTMLElement).hidden,
      `${locale.id} closes the menu after the choice`
    );
  }

  // The persisted choice must survive a reload of the same origin.
  const last = LOCALES[LOCALES.length - 1];
  const stored = win.localStorage.getItem("webadb.online:locale");
  ok(stored === last.id, `the choice is stored (${stored})`);

  dom.window.close();
}

{
  // An explicit ?lang= wins over the stored choice.
  const dom = makeDom("http://localhost/blog/?lang=ja");
  const doc = dom.window.document;
  const current = doc.querySelector(".blog-lang-current") as HTMLElement;
  ok(current.textContent === "日本語", `?lang=ja selects Japanese (${current.textContent})`);
  dom.window.close();
}

{
  // Every locale the registry offers must have a dictionary, or the
  // switcher would fall back to raw keys.
  const locales = JSON.parse(
    readFileSync(join(root, "blog", "locales", "locales.json"), "utf8")
  ) as { id: string }[];
  for (const locale of locales) {
    ok(
      !!DICT[locale.id] && Object.keys(DICT[locale.id]).length > 0,
      `${locale.id} has a dictionary`
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} blog switcher check(s) failed`);
  process.exit(1);
}
console.log("\nall blog switcher checks passed");
