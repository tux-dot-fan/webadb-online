import type { Metadata } from "next";

import {
  ToolsIndexPage,
  toolsIndexJsonLd,
  toolsIndexMetadata,
} from "@/components/tools/ToolsIndexPage";
import { messagesFor } from "@/lib/tools/messages";
import { TOOL_LOCALES } from "@/lib/tools/registry";
import type { Locale } from "@/lib/i18n/locales";

/** The locales this tree is built for. */
const LOCALES: Locale[] = TOOL_LOCALES.filter((l) => l !== "en");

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
