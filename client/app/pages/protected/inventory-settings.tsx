import { inventorySettingsPageOps } from "~/features/inventory-settings";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Inventory settings" }];
}

export default function InventorySettingsRoute() {
  const { t } = useI18n();

  return (
    <Page
      title={t("inventorySettings.title")}
      description={t("inventorySettings.description")}
    >
      <OpsProvider store={inventorySettingsPageOps}>
        {({ components }) => components.getInventorySettings}
      </OpsProvider>
    </Page>
  );
}
