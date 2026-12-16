import type { Metadata } from "next";

import {
  DatabaseViewerPage,
  databaseViewerJsonLd,
  databaseViewerMetadata,
} from "@/components/tools/DatabaseViewerPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = databaseViewerMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <DatabaseViewerPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: databaseViewerJsonLd("en", messages),
        }}
      />
    </>
  );
}
