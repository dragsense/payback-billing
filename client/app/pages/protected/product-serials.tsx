import { useInventorySettings } from "~/features/inventory-settings";
import { productSerialsListOps } from "~/features/product-serials";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Serial numbers" }];
}

export default function ProductSerialsPage() {
  const { t } = useI18n();
  const { inventoryEnabled, serialTracking } = useInventorySettings();

  return (
    <Page
      title={t("productSerials.title")}
      description={
        inventoryEnabled && serialTracking
          ? t("productSerials.description")
          : t("productSerials.notEnabled")
      }
    >
      <OpsProvider store={productSerialsListOps}>
        {({ components }) => components.listProductSerials}
      </OpsProvider>
    </Page>
  );
}
