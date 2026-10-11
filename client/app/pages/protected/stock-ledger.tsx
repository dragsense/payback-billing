import { stockLedgerPageOps } from "~/features/inventory-movements";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Stock ledger" }];
}

export default function StockLedgerPage() {
  const { t } = useI18n();

  return (
    <Page title={t("stockLedger.title")} description={t("stockLedger.description")}>
      <OpsProvider store={stockLedgerPageOps}>
        {({ components }) => components.listStockLedger}
      </OpsProvider>
    </Page>
  );
}
