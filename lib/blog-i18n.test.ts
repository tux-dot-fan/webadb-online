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
    <a class="main-nav-link" data-i18n="Uninstall preinstalled apps"
       href="https://webadb.online/tools/uninstall-preinstalled-apps/">Uninstall preinstalled apps</a>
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
  { id: "ko", label: "Korean", native: "한국어" },
  { id: "ru", label: "Russian", native: "Русский" },
  { id: "es", label: "Spanish", native: "Español" },
  { id: "pt-BR", label: "Portuguese (Brazil)", native: "Português (Brasil)" },
  { id: "de", label: "German", native: "Deutsch" },
];

const DICT: Record<string, Record<string, string>> = {
  en: {
    Home: "Home",
    Archives: "Archives",
    Language: "Language",
    "Uninstall preinstalled apps": "Uninstall preinstalled apps",
  },
  "zh-CN": {
    Home: "首页",
    Archives: "归档",
    Language: "语言",
    "Uninstall preinstalled apps": "卸载预装应用",
  },
  ja: {
    Home: "ホーム",
    Archives: "アーカイブ",
    Language: "言語",
    "Uninstall preinstalled apps": "プリインストールアプリを除去",
  },
  ko: {
    Home: "홈",
    Archives: "아카이브",
    Language: "언어",
    "Uninstall preinstalled apps": "사전 설치된 앱 제거",
  },
  ru: {
    Home: "Главная",
    Archives: "Архив",
    Language: "Язык",
    "Uninstall preinstalled apps": "Удалить предустановленные приложения",
  },
  es: {
    Home: "Inicio",
    Archives: "Archivos",
    Language: "Idioma",
    "Uninstall preinstalled apps": "Desinstalar apps preinstaladas",
  },
  "pt-BR": {
    Home: "Início",
    Archives: "Arquivos",
    Language: "Idioma",
    "Uninstall preinstalled apps": "Desinstalar apps pré-instalados",
  },
  de: {
    Home: "Start",
    Archives: "Archiv",
    Language: "Sprache",
    "Uninstall preinstalled apps": "Vorinstallierte Apps deinstallieren",
  },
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

console.log("blog /tools/ nav links");

{
  // The blog's nav carries ONE tools link, written as an absolute English
  // URL (url_for would otherwise prefix /blog/). The runtime script has
  // to point it at the reader's language — and the rewrite must be
  // IDEMPOTENT, because after the first switch the href it starts from
  // is no longer the original English one.
  const dom = makeDom();
  const doc = dom.window.document;
  const link = () =>
    doc.querySelector('#main-nav a[href*="/tools/"]') as HTMLAnchorElement;

  const base = "https://webadb.online/tools/uninstall-preinstalled-apps/";
  ok(link().getAttribute("href") === base, "the mark-up ships the English URL");

  const expect: Record<string, string> = {
    en: base,
    "zh-CN": "https://webadb.online/tools/zh-CN/uninstall-preinstalled-apps/",
    ja: "https://webadb.online/tools/ja/uninstall-preinstalled-apps/",
  };

  // Visit every locale twice, in an order that would compound a
  // non-idempotent rewrite (ja -> zh-CN -> ja -> en).
  const order = ["ja", "zh-CN", "ja", "zh-CN", "en", "ja", "en"];
  for (const id of order) {
    (doc.querySelector(".blog-lang-button") as HTMLButtonElement).click();
    const item = [...doc.querySelectorAll(".blog-lang-item")].find(
      (el) => (el as HTMLElement).dataset.locale === id
    ) as HTMLButtonElement;
    item.click();
    ok(
      link().getAttribute("href") === expect[id],
      `switching to ${id} points the tools link at ${id} (${link().getAttribute("href")})`
    );
  }

  // A post body that mentions a /tools/ path must NOT be rewritten.
  const body = doc.createElement("a");
  body.id = "post-body-link";
  body.setAttribute("href", "https://webadb.online/tools/whatever/");
  doc.body.appendChild(body);
  (doc.querySelector(".blog-lang-button") as HTMLButtonElement).click();
  (
    [...doc.querySelectorAll(".blog-lang-item")].find(
      (el) => (el as HTMLElement).dataset.locale === "ja"
    ) as HTMLButtonElement
  ).click();
  ok(
    doc.getElementById("post-body-link")!.getAttribute("href") ===
      "https://webadb.online/tools/whatever/",
    "a non-nav /tools/ link is left alone"
  );

  dom.window.close();
}

if (failures > 0) {
  console.error(`\n${failures} blog switcher check(s) failed`);
  process.exit(1);
}
console.log("\nall blog switcher checks passed");
