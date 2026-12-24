"use client";

import type { Locale } from "@/lib/i18n/locales";
import type { CommonMessages, MirrorMessages } from "@/lib/tools/messages/types";
import { ScrcpyTool } from "./ScrcpyTool";

export interface ScreenMirrorProps {
  locale: Locale;
  messages: MirrorMessages;
  common: CommonMessages;
}

export function ScreenMirror({ locale, messages }: ScreenMirrorProps) {
  return <ScrcpyTool mode="mirror" locale={locale} messages={messages} />;
}
