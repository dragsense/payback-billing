import { Button } from "~/components/ui/button";
import { salesReturnsListOps } from "~/features/sales-returns";
import { useSalesSettings } from "~/features/sales-settings";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Sales returns" }];
}

export default function SalesReturnsPage() {
  const { t } = useI18n();
  const { linkedReturns } = useSalesSettings();
  const createOp = useOp(salesReturnsListOps, "createSalesReturn");

  return (
    <Page
      title={t("salesReturns.title")}
      description={
        linkedReturns
          ? t("salesReturns.description")
          : t("salesReturns.notEnabled")
      }
      actions={
        createOp.allowed && linkedReturns ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("salesReturns.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider store={salesReturnsListOps}>
        {({ components }) => components.listSalesReturns}
      </OpsProvider>
    </Page>
  );
}
