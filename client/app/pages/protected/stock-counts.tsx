import { Button } from "~/components/ui/button";
import { useInventorySettings } from "~/features/inventory-settings";
import { stockCountsListOps } from "~/features/stock-counts";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Stock counts" }];
}

export default function StockCountsPage() {
  const { t } = useI18n();
  const { inventoryEnabled } = useInventorySettings();
  const createOp = useOp(stockCountsListOps, "createStockCount");

  return (
    <Page
      title={t("stockCounts.title")}
      description={
        inventoryEnabled
          ? t("stockCounts.description")
          : t("stockCounts.notEnabled")
      }
      actions={
        createOp.allowed && inventoryEnabled ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("stockCounts.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={stockCountsListOps}>
        {({ components }) => components.listStockCounts}
      </OpsProvider>
    </Page>
  );
}
