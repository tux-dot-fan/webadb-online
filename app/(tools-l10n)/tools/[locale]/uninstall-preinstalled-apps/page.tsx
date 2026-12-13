import type { Metadata } from "next";

import { ToolsChrome } from "@/components/tools/ToolsChrome";
import {
  UninstallToolPage,
  uninstallToolJsonLd,
  uninstallToolMetadata,
} from "@/components/tools/UninstallToolPage";
import { messagesFor } from "@/lib/tools/messages";
import { TOOLS, localizedIndexPath } from "@/lib/tools/registry";
import type { PackageTier } from "@/lib/tools/catalog";
import type { ToolsMessages } from "@/lib/tools/messages";
import type { Locale } from "@/lib/i18n/locales";

/** The locales this tree is built for. */
const LOCALES: Locale[] = ["zh-CN", "ja"];

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const lang = (LOCALES.includes(locale as Locale) ? locale : "en") as Locale;
  return uninstallToolMetadata(lang, messagesFor(lang));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const lang = (LOCALES.includes(locale as Locale) ? locale : "en") as Locale;
  const messages = messagesFor(lang);
  return (
    <>
      <ToolsChrome
        locale={lang}
        tool={TOOLS[0]}
        languageLabel={messages.common.language}
        themeLightLabel={messages.common.themeLight}
        themeDarkLabel={messages.common.themeDark}
        sectionName={messages.common.sectionName}
        backToAppLabel={messages.common.backToApp}
        blogLabel={messages.common.blog}
        toolsIndexPath={localizedIndexPath(lang)}
        appUrl="/"
        blogUrl="/blog/"
      />
      <UninstallToolPage
        locale={lang}
        messages={messages}
        tierLabels={tierLabelsFor(messages)}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: uninstallToolJsonLd(lang, messages),
        }}
      />
    </>
  );
}
