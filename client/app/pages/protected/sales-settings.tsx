import { salesSettingsPageOps } from "~/features/sales-settings";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Sales settings" }];
}

export default function SalesSettingsRoute() {
  const { t } = useI18n();

  return (
    <Page
      title={t("salesSettings.title")}
      description={t("salesSettings.description")}
    >
      <OpsProvider store={salesSettingsPageOps}>
        {({ components }) => components.getSalesSettings}
      </OpsProvider>
    </Page>
  );
}
