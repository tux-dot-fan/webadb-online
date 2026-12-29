import type { Metadata } from "next";

import {
  CrashCollectorPage,
  crashCollectorJsonLd,
  crashCollectorMetadata,
} from "@/components/tools/CrashCollectorPage";
import { messagesFor } from "@/lib/tools/messages";
import { TOOL_LOCALES } from "@/lib/tools/registry";
import type { Locale } from "@/lib/i18n/locales";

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
  return crashCollectorMetadata(lang, messagesFor(lang));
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
      <CrashCollectorPage locale={lang} messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: crashCollectorJsonLd(lang, messages),
        }}
      />
    </>
  );
}
