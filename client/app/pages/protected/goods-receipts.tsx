import { Button } from "~/components/ui/button";
import { goodsReceiptsListOps } from "~/features/goods-receipts";
import { useInventorySettings } from "~/features/inventory-settings";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Goods receipts" }];
}

export default function GoodsReceiptsPage() {
  const { t } = useI18n();
  const { inventoryEnabled, separateGrn } = useInventorySettings();
  const createOp = useOp(goodsReceiptsListOps, "createGoodsReceipt");
  // Receipts are their own document only where the business chose that.
  const usable = inventoryEnabled && separateGrn;

  return (
    <Page
      title={t("goodsReceipts.title")}
      description={
        usable ? t("goodsReceipts.description") : t("goodsReceipts.notEnabled")
      }
      actions={
        createOp.allowed && usable ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("goodsReceipts.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={goodsReceiptsListOps}>
        {({ components }) => components.listGoodsReceipts}
      </OpsProvider>
    </Page>
  );
}
