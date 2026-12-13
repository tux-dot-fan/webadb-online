import type { Metadata } from "next";

import { ToolsChrome } from "@/components/tools/ToolsChrome";
import {
  ToolsIndexPage,
  toolsIndexJsonLd,
  toolsIndexMetadata,
} from "@/components/tools/ToolsIndexPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = toolsIndexMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <ToolsChrome
        locale="en"
        tool={null}
        languageLabel={messages.common.language}
        themeLightLabel={messages.common.themeLight}
        themeDarkLabel={messages.common.themeDark}
        sectionName={messages.common.sectionName}
        backToAppLabel={messages.common.backToApp}
        blogLabel={messages.common.blog}
        toolsIndexPath="/tools/"
        appUrl="/"
        blogUrl="/blog/"
      />
      <ToolsIndexPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: toolsIndexJsonLd("en", messages),
        }}
      />
    </>
  );
}
