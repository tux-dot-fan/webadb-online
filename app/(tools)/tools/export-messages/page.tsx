import type { Metadata } from "next";

import { ToolsChrome } from "@/components/tools/ToolsChrome";
import {
  ExportToolPage,
  exportToolJsonLd,
  exportToolMetadata,
} from "@/components/tools/ExportToolPage";
import { messagesFor } from "@/lib/tools/messages";
import { TOOLS, localizedIndexPath } from "@/lib/tools/registry";

export const metadata: Metadata = exportToolMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  const tool = TOOLS.find((t) => t.id === "export-messages") ?? TOOLS[0];
  return (
    <>
      <ToolsChrome
        locale="en"
        tool={tool}
        languageLabel={messages.common.language}
        themeLightLabel={messages.common.themeLight}
        themeDarkLabel={messages.common.themeDark}
        sectionName={messages.common.sectionName}
        backToAppLabel={messages.common.backToApp}
        blogLabel={messages.common.blog}
        toolsIndexPath={localizedIndexPath("en")}
        appUrl="/"
        blogUrl="/blog/"
      />
      <ExportToolPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: exportToolJsonLd("en", messages),
        }}
      />
    </>
  );
}
