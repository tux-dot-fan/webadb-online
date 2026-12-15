import type { Metadata } from "next";

import {
  FrequencyLabPage,
  frequencyLabJsonLd,
  frequencyLabMetadata,
} from "@/components/tools/FrequencyLabPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = frequencyLabMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <FrequencyLabPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: frequencyLabJsonLd("en", messages),
        }}
      />
    </>
  );
}
