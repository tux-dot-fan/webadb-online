import { Workspace } from "@/components/Workspace";
import { I18nProvider } from "@/lib/i18n/provider";
import { BUILD_GIT_HASH, BUILD_TIMESTAMP, BUILD_VERSION } from "@/app/build-info";

export default function Page() {
  return (
    <I18nProvider>
      <Workspace
        buildVersion={BUILD_VERSION}
        buildGitHash={BUILD_GIT_HASH}
        buildTimestamp={BUILD_TIMESTAMP}
      />
    </I18nProvider>
  );
}