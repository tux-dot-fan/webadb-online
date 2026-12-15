import type { Metadata } from "next";

import {
  ApkAnalyzerPage,
  apkAnalyzerJsonLd,
  apkAnalyzerMetadata,
} from "@/components/tools/ApkAnalyzerPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = apkAnalyzerMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <ApkAnalyzerPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: apkAnalyzerJsonLd("en", messages),
        }}
      />
    </>
  );
}
