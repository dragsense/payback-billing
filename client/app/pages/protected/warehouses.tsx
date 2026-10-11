import { Button } from "~/components/ui/button";
import { useInventorySettings } from "~/features/inventory-settings";
import { warehousesListOps } from "~/features/warehouses";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Warehouses" }];
}

export default function WarehousesPage() {
  const { t } = useI18n();
  const { multiWarehouse } = useInventorySettings();
  const createOp = useOp(warehousesListOps, "createWarehouse");

  return (
    <Page
      title={t("warehouses.title")}
      // With one warehouse there is nothing to add — say what would allow it.
      description={
        multiWarehouse ? t("warehouses.description") : t("warehouses.singleOnly")
      }
      actions={
        createOp.allowed && multiWarehouse ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("warehouses.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={warehousesListOps}>
        {({ components }) => components.listWarehouses}
      </OpsProvider>
    </Page>
  );
}
