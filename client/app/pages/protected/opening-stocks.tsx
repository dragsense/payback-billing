import { Button } from "~/components/ui/button";
import { useInventorySettings } from "~/features/inventory-settings";
import { openingStocksListOps } from "~/features/opening-stocks";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Opening stock" }];
}

export default function OpeningStocksPage() {
  const { t } = useI18n();
  const { inventoryEnabled } = useInventorySettings();
  const createOp = useOp(openingStocksListOps, "createOpeningStock");

  return (
    <Page
      title={t("openingStocks.title")}
      // Nothing can be entered until inventory is on — say so up front.
      description={
        inventoryEnabled
          ? t("openingStocks.description")
          : t("openingStocks.notEnabled")
      }
      actions={
        createOp.allowed && inventoryEnabled ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("openingStocks.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={openingStocksListOps}>
        {({ components }) => components.listOpeningStocks}
      </OpsProvider>
    </Page>
  );
}
