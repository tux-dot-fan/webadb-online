import type { Metadata } from "next";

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
