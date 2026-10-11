import { Button } from "~/components/ui/button";
import { useInventorySettings } from "~/features/inventory-settings";
import { stockAdjustmentsListOps } from "~/features/stock-adjustments";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Stock adjustments" }];
}

export default function StockAdjustmentsPage() {
  const { t } = useI18n();
  const { inventoryEnabled } = useInventorySettings();
  const createOp = useOp(stockAdjustmentsListOps, "createStockAdjustment");

  return (
    <Page
      title={t("stockAdjustments.title")}
      description={
        inventoryEnabled
          ? t("stockAdjustments.description")
          : t("stockAdjustments.notEnabled")
      }
      actions={
        createOp.allowed && inventoryEnabled ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("stockAdjustments.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={stockAdjustmentsListOps}>
        {({ components }) => components.listStockAdjustments}
      </OpsProvider>
    </Page>
  );
}
