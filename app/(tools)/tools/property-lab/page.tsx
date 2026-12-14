import type { Metadata } from "next";

import {
  PropertyLabPage,
  propertyLabJsonLd,
  propertyLabMetadata,
} from "@/components/tools/PropertyLabPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = propertyLabMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <PropertyLabPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: propertyLabJsonLd("en", messages),
        }}
      />
    </>
  );
}
