import { businessDashboardPageOps } from "~/features/dashboard";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Dashboard" }];
}

export default function AdminDashboardRoute() {
  const { t } = useI18n();

  return (
    <Page
      title={t("dashboard.business.title")}
      description={t("dashboard.business.description")}
    >
      <OpsProvider store={businessDashboardPageOps}>
        {({ components }) => components.businessDashboard}
      </OpsProvider>
    </Page>
  );
}
