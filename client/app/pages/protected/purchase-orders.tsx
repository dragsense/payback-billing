import { Button } from "~/components/ui/button";
import { useInventorySettings } from "~/features/inventory-settings";
import { purchaseOrdersListOps } from "~/features/purchase-orders";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Purchase orders" }];
}

export default function PurchaseOrdersPage() {
  const { t } = useI18n();
  const { inventoryEnabled } = useInventorySettings();
  const createOp = useOp(purchaseOrdersListOps, "createPurchaseOrder");

  return (
    <Page
      title={t("purchaseOrders.title")}
      description={
        inventoryEnabled
          ? t("purchaseOrders.description")
          : t("purchaseOrders.notEnabled")
      }
      actions={
        createOp.allowed && inventoryEnabled ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("purchaseOrders.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={purchaseOrdersListOps}>
        {({ components }) => components.listPurchaseOrders}
      </OpsProvider>
    </Page>
  );
}
