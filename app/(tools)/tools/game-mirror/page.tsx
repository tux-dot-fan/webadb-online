import type { Metadata } from "next";

import {
  GameMirrorPage,
  gameMirrorJsonLd,
  gameMirrorMetadata,
} from "@/components/tools/GameMirrorPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = gameMirrorMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <GameMirrorPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: gameMirrorJsonLd("en", messages),
        }}
      />
    </>
  );
}
