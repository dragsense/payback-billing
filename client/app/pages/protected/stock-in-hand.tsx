import { stockInHandPageOps } from "~/features/inventory-movements";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Stock in hand" }];
}

export default function StockInHandPage() {
  const { t } = useI18n();

  return (
    <Page title={t("stockInHand.title")} description={t("stockInHand.description")}>
      <OpsProvider store={stockInHandPageOps}>
        {({ components }) => components.listStockBalances}
      </OpsProvider>
    </Page>
  );
}
