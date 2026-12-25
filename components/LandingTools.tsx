"use client";

/**
 * The bridge from the main app to the /tools/ section.
 *
 * The tools section is its own mini-site with indexable pages, but the
 * homepage is the page most visitors and crawlers see first. This block
 * gives every tool a link from the homepage, grouped by the same four
 * categories the tools index uses — without turning the landing page
 * into a second copy of the tools site.
 */

import { TOOLS, TOOL_CATEGORY_ORDER, localizedToolPath } from "@/lib/tools/registry";
import { messagesFor } from "@/lib/tools/messages";
import { useI18n } from "@/lib/i18n/provider";
import { ToolIcon } from "@/components/tools/ToolIcon";

export function LandingTools() {
  const { t, locale } = useI18n();
  const toolMessages = messagesFor(locale);
  const index = toolMessages.index;
  const allHref = locale === "en" ? "/tools/" : `/tools/${locale}/`;

  return (
    <section className="landing-tools" aria-label={t("Browser tools")}>
      <div className="landing-tools-head">
        <div>
          <h2 className="landing-section-title">{t("Browser tools")}</h2>
          <p className="landing-tools-lead">
            {t("More Android tools that run in the browser.")}
          </p>
        </div>
        <a className="landing-tools-all" href={allHref}>
          {t("See all tools")} →
        </a>
      </div>

      <div className="landing-tools-grid">
        {TOOL_CATEGORY_ORDER.map((category) => {
          const copy = index.categories[category];
          const tools = TOOLS.filter((tool) => tool.category === category);
          return (
            <article className="landing-tool-category" key={category}>
              <h3 className="landing-tool-category-name">{copy.name}</h3>
              <p className="landing-tool-category-desc">{copy.summary}</p>
              <ul className="landing-tool-links">
                {tools.map((tool) => (
                  <li key={tool.id}>
                    <a href={localizedToolPath(tool.path, locale)}>
                      <span className="landing-tool-link-icon" aria-hidden="true">
                        <ToolIcon id={tool.id} />
                      </span>
                      <span>{index.tools[tool.id]?.name ?? tool.id}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </section>
  );
}
