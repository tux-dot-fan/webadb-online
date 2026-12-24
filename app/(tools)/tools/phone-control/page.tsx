import type { Metadata } from "next";

import {
  PhoneControlPage,
  phoneControlJsonLd,
  phoneControlMetadata,
} from "@/components/tools/PhoneControlPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = phoneControlMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <PhoneControlPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: phoneControlJsonLd("en", messages),
        }}
      />
    </>
  );
}
