import type { Metadata } from "next";

import { ToolsChrome } from "@/components/tools/ToolsChrome";
import {
  UninstallToolPage,
  uninstallToolJsonLd,
  uninstallToolMetadata,
} from "@/components/tools/UninstallToolPage";
import { messagesFor } from "@/lib/tools/messages";
import { TOOLS } from "@/lib/tools/registry";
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
      <ToolsChrome
        locale="en"
        tool={TOOLS[0]}
        languageLabel={messages.common.language}
        themeLightLabel={messages.common.themeLight}
        themeDarkLabel={messages.common.themeDark}
        sectionName={messages.common.sectionName}
        backToAppLabel={messages.common.backToApp}
        blogLabel={messages.common.blog}
        toolsIndexPath="/tools/"
        appUrl="/"
        blogUrl="/blog/"
      />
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
