import type { Metadata } from "next";

import {
  BatteryDoctorPage,
  batteryDoctorJsonLd,
  batteryDoctorMetadata,
} from "@/components/tools/BatteryDoctorPage";
import { messagesFor } from "@/lib/tools/messages";

export const metadata: Metadata = batteryDoctorMetadata("en", messagesFor("en"));

export default function Page() {
  const messages = messagesFor("en");
  return (
    <>
      <BatteryDoctorPage locale="en" messages={messages} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: batteryDoctorJsonLd("en", messages),
        }}
      />
    </>
  );
}
