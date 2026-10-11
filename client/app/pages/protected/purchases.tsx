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
  const { inventoryEnabled, separateGrn } = useInventorySettings();
  const createOp = useOp(purchasesListOps, "createPurchase");

  return (
    <Page
      title={t("purchases.title")}
      // Without separate goods receipts this page is the purchase bill.
      description={
        !inventoryEnabled
          ? t("purchases.notEnabled")
          : separateGrn
            ? t("purchases.description")
            : t("purchases.descriptionBill")
      }
      actions={
        createOp.allowed && inventoryEnabled ? (
          <Button type="button" onClick={() => createOp.open()}>
            {separateGrn ? t("purchases.new") : t("purchases.newBill")}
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
