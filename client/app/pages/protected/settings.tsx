import { settingsPageOps } from "~/features/settings";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Settings" }];
}

export default function SettingsRoute() {
  const { t } = useI18n();

  return (
    <Page title={t("settings.title")} description={t("settings.description")}>
      <OpsProvider store={settingsPageOps} />
    </Page>
  );
}
