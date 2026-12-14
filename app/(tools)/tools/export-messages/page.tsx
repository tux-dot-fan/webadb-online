import type { Metadata } from "next";

import {
  ExportToolPage,
  exportToolJsonLd,
  exportToolMetadata,
} from "@/components/tools/ExportToolPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = exportToolMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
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
