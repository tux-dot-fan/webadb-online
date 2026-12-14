import type { Metadata } from "next";

import {
  IdentityToolPage,
  identityToolJsonLd,
  identityToolMetadata,
} from "@/components/tools/IdentityToolPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = identityToolMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <IdentityToolPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: identityToolJsonLd("en", messages),
        }}
      />
    </>
  );
}
