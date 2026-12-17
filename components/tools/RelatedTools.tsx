/**
 * The tools that go together with this one.
 *
 * The navigation column on the left lists every tool, so nothing is
 * hidden — but a list is a list, and it does not say which tool a
 * reader is likely to want after this one. Somebody who has just read
 * an app's database usually wants the crash logs next. Somebody who
 * has just read the battery wants the frequency lab.
 *
 * These are the links that carry that context. They are real links to
 * real pages, so a crawler sees them and a reader can follow them.
 *
 * The relation is data, not copy: it lives in the tool registry, so a
 * new tool declares what it belongs with and the section appears
 * without anybody editing eleven pages.
 */

import Link from "next/link";

import type { Locale } from "@/lib/i18n/locales";
import type { ToolsMessages } from "@/lib/tools/messages";
import { TOOLS, localizedToolPath } from "@/lib/tools/registry";

export interface RelatedToolsProps {
  /** The locale this page is rendered in. */
  locale: Locale;
  /** The message catalogue for the locale. */
  messages: ToolsMessages;
  /** The tool this page is about. */
  toolId: string;
}

export function RelatedTools({ locale, messages, toolId }: RelatedToolsProps) {
  const tool = TOOLS.find((t) => t.id === toolId);
  if (!tool) return null;

  const related = tool.related
    .map((id) => TOOLS.find((t) => t.id === id))
    .filter((t): t is (typeof TOOLS)[number] => !!t);
  if (related.length === 0) return null;

  return (
    <section className="tk-section tk-related">
      <div className="tk-section-head">
        <h2 className="tk-h2">{messages.common.related.heading}</h2>
        <p className="tk-lead">{messages.common.related.lead}</p>
      </div>
      <div className="tk-card-grid">
        {related.map((other) => {
          const copy = messages.index.tools[other.id];
          return (
            <Link
              key={other.id}
              href={localizedToolPath(other.path, locale)}
              className="tk-card tk-related-card"
            >
              <h3 className="tk-h3">{copy?.name ?? other.id}</h3>
              <p className="tk-body">{copy?.summary ?? ""}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
