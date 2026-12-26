"use client";

import type { Locale } from "@/lib/i18n/locales";
import type { CommonMessages, MirrorMessages } from "@/lib/tools/messages/types";
import { ScrcpyTool } from "./ScrcpyTool";

export interface GameMirrorProps {
  locale: Locale;
  messages: MirrorMessages;
  common: CommonMessages;
}

export function GameMirror({ locale, messages }: GameMirrorProps) {
  return <ScrcpyTool mode="game" locale={locale} messages={messages} />;
}
