import { Button } from "~/components/ui/button";
import { useInventorySettings } from "~/features/inventory-settings";
import { purchasesListOps } from "~/features/purchases";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Purchase invoices" }];
}

export default function PurchasesPage() {
  const { t } = useI18n();
  const { inventoryEnabled } = useInventorySettings();
  const createOp = useOp(purchasesListOps, "createPurchase");

  return (
    <Page
      title={t("purchases.title")}
      description={
        inventoryEnabled
          ? t("purchases.descriptionBill")
          : t("purchases.notEnabled")
      }
      actions={
        createOp.allowed && inventoryEnabled ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("purchases.newBill")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={purchasesListOps}>
        {({ components }) => components.listPurchases}
      </OpsProvider>
    </Page>
  );
}
