import type { Metadata } from "next";

import {
  CrashCollectorPage,
  crashCollectorJsonLd,
  crashCollectorMetadata,
} from "@/components/tools/CrashCollectorPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = crashCollectorMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <CrashCollectorPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: crashCollectorJsonLd("en", messages),
        }}
      />
    </>
  );
}
