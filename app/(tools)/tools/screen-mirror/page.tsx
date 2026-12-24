import type { Metadata } from "next";

import {
  ScreenMirrorPage,
  screenMirrorJsonLd,
  screenMirrorMetadata,
} from "@/components/tools/ScreenMirrorPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = screenMirrorMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <ScreenMirrorPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: screenMirrorJsonLd("en", messages),
        }}
      />
    </>
  );
}
