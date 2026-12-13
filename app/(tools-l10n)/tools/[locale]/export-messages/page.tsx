import type { Metadata } from "next";

import { ToolsChrome } from "@/components/tools/ToolsChrome";
import {
  ExportToolPage,
  exportToolJsonLd,
  exportToolMetadata,
} from "@/components/tools/ExportToolPage";
import { messagesFor } from "@/lib/tools/messages";
import { TOOLS, localizedIndexPath } from "@/lib/tools/registry";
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
  return exportToolMetadata(lang, messagesFor(lang));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const lang = (LOCALES.includes(locale as Locale) ? locale : "en") as Locale;
  const messages = messagesFor(lang);
  const tool = TOOLS.find((t) => t.id === "export-messages") ?? TOOLS[0];
  return (
    <>
      <ToolsChrome
        locale={lang}
        tool={tool}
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
      <ExportToolPage locale={lang} messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: exportToolJsonLd(lang, messages),
        }}
      />
    </>
  );
}
