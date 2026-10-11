import { salesReportsPageOps } from "~/features/inventory-reports";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Sales reports" }];
}

export default function SalesReportsPage() {
  const { t } = useI18n();

  return (
    <Page
      title={t("inventoryReports.sales.title")}
      description={t("inventoryReports.sales.description")}
    >
      <OpsProvider store={salesReportsPageOps}>
        {({ components }) => components.listReports}
      </OpsProvider>
    </Page>
  );
}
