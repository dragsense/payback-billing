import { useInventorySettings } from "~/features/inventory-settings";
import { inventoryReportsPageOps } from "~/features/inventory-reports";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Reports" }];
}

export default function ReportsPage() {
  const { t } = useI18n();
  const { inventoryEnabled } = useInventorySettings();

  return (
    <Page
      title={t("inventoryReports.title")}
      description={
        inventoryEnabled
          ? t("inventoryReports.description")
          : t("inventoryReports.notEnabled")
      }
    >
      <OpsProvider store={inventoryReportsPageOps}>
        {({ components }) => components.listReports}
      </OpsProvider>
    </Page>
  );
}
