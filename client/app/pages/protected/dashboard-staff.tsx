import { staffDashboardPageOps } from "~/features/dashboard";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Dashboard" }];
}

export default function StaffDashboardRoute() {
  const { t } = useI18n();

  return (
    <Page
      title={t("dashboard.staff.title")}
      description={t("dashboard.staff.description")}
    >
      <OpsProvider store={staffDashboardPageOps}>
        {({ components }) => components.staffDashboard}
      </OpsProvider>
    </Page>
  );
}
