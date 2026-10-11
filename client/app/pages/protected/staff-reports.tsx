import { staffReportsPageOps } from "~/features/inventory-reports";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Staff reports" }];
}

export default function StaffReportsPage() {
  const { t } = useI18n();

  return (
    <Page
      title={t("inventoryReports.staff.title")}
      description={t("inventoryReports.staff.description")}
    >
      <OpsProvider store={staffReportsPageOps}>
        {({ components }) => components.listReports}
      </OpsProvider>
    </Page>
  );
}
