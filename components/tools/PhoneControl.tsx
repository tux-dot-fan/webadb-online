"use client";

import type { Locale } from "@/lib/i18n/locales";
import type { CommonMessages, ControlMessages } from "@/lib/tools/messages/types";
import { ScrcpyTool } from "./ScrcpyTool";

export interface PhoneControlProps {
  locale: Locale;
  messages: ControlMessages;
  common: CommonMessages;
}

export function PhoneControl({ locale, messages }: PhoneControlProps) {
  return <ScrcpyTool mode="control" locale={locale} messages={messages} />;
}
