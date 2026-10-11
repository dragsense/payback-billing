import { Button } from "~/components/ui/button";
import { useInventorySettings } from "~/features/inventory-settings";
import { stockTransfersListOps } from "~/features/stock-transfers";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Stock transfers" }];
}

export default function StockTransfersPage() {
  const { t } = useI18n();
  const { inventoryEnabled, multiWarehouse } = useInventorySettings();
  const createOp = useOp(stockTransfersListOps, "createStockTransfer");
  // A transfer needs somewhere to transfer to.
  const usable = inventoryEnabled && multiWarehouse;

  return (
    <Page
      title={t("stockTransfers.title")}
      description={
        usable ? t("stockTransfers.description") : t("stockTransfers.notEnabled")
      }
      actions={
        createOp.allowed && usable ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("stockTransfers.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={stockTransfersListOps}>
        {({ components }) => components.listStockTransfers}
      </OpsProvider>
    </Page>
  );
}
