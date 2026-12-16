import type { Metadata } from "next";

import {
  SensorSimulatorPage,
  sensorSimulatorJsonLd,
  sensorSimulatorMetadata,
} from "@/components/tools/SensorSimulatorPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = sensorSimulatorMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <SensorSimulatorPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: sensorSimulatorJsonLd("en", messages),
        }}
      />
    </>
  );
}
