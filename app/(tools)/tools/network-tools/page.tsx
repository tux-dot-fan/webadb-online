import type { Metadata } from "next";

import {
  NetworkToolsPage,
  networkToolsJsonLd,
  networkToolsMetadata,
} from "@/components/tools/NetworkToolsPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = networkToolsMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <NetworkToolsPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: networkToolsJsonLd("en", messages),
        }}
      />
    </>
  );
}
