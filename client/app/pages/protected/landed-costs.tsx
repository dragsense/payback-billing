import { Button } from "~/components/ui/button";
import { useInventorySettings } from "~/features/inventory-settings";
import { landedCostsListOps } from "~/features/landed-costs";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Landed costs" }];
}

export default function LandedCostsPage() {
  const { t } = useI18n();
  const { inventoryEnabled, landedCost } = useInventorySettings();
  const createOp = useOp(landedCostsListOps, "createLandedCost");
  // Landed cost is its own switch in the inventory settings.
  const usable = inventoryEnabled && landedCost;

  return (
    <Page
      title={t("landedCosts.title")}
      description={
        usable ? t("landedCosts.description") : t("landedCosts.notEnabled")
      }
      actions={
        createOp.allowed && usable ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("landedCosts.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={landedCostsListOps}>
        {({ components }) => components.listLandedCosts}
      </OpsProvider>
    </Page>
  );
}
