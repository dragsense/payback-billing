import { Button } from "~/components/ui/button";
import { useInventorySettings } from "~/features/inventory-settings";
import { purchaseReturnsListOps } from "~/features/purchase-returns";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Purchase returns" }];
}

export default function PurchaseReturnsPage() {
  const { t } = useI18n();
  const { inventoryEnabled } = useInventorySettings();
  const createOp = useOp(purchaseReturnsListOps, "createPurchaseReturn");

  return (
    <Page
      title={t("purchaseReturns.title")}
      description={
        inventoryEnabled
          ? t("purchaseReturns.description")
          : t("purchaseReturns.notEnabled")
      }
      actions={
        createOp.allowed && inventoryEnabled ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("purchaseReturns.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={purchaseReturnsListOps}>
        {({ components }) => components.listPurchaseReturns}
      </OpsProvider>
    </Page>
  );
}
