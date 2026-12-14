import type { Metadata } from "next";

import {
  UninstallToolPage,
  uninstallToolJsonLd,
  uninstallToolMetadata,
} from "@/components/tools/UninstallToolPage";
import { messagesFor } from "@/lib/tools/messages";
import type { PackageTier } from "@/lib/tools/catalog";
import type { ToolsMessages } from "@/lib/tools/messages";

/**
 * The tier badge labels, taken from the tier explainer.
 *
 * The explainer's four cards are in the same order as `TIER_ORDER`, so
 * the badge text and the explainer can never drift apart — and both
 * are translated, because both come from the same message catalogue.
 */
function tierLabelsFor(messages: ToolsMessages): Record<PackageTier, string> {
  const items = messages.uninstall.tiers.items;
  return {
    recommended: items[0]?.name ?? "recommended",
    advanced: items[1]?.name ?? "advanced",
    expert: items[2]?.name ?? "expert",
    never: items[3]?.name ?? "never",
  };
}

export const metadata: Metadata = uninstallToolMetadata(
  "en",
  messagesFor("en"),
);

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <UninstallToolPage
        locale="en"
        messages={messages}
        tierLabels={tierLabelsFor(messages)}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: uninstallToolJsonLd("en", messages),
        }}
      />
    </>
  );
}
