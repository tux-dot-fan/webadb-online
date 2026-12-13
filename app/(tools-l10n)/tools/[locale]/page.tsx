import type { Metadata } from "next";

import { ToolsChrome } from "@/components/tools/ToolsChrome";
import {
  ToolsIndexPage,
  toolsIndexJsonLd,
  toolsIndexMetadata,
} from "@/components/tools/ToolsIndexPage";
import { messagesFor } from "@/lib/tools/messages";
import { localizedIndexPath } from "@/lib/tools/registry";
import type { Locale } from "@/lib/i18n/locales";

/** The locales this tree is built for. */
const LOCALES: Locale[] = ["zh-CN", "ja"];

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const lang = (LOCALES.includes(locale as Locale) ? locale : "en") as Locale;
  return toolsIndexMetadata(lang, messagesFor(lang));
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
        tool={null}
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
      <ToolsIndexPage locale={lang} messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: toolsIndexJsonLd(lang, messages),
        }}
      />
    </>
  );
}
