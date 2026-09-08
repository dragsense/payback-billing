import { ownerDashboardPageOps } from "~/features/dashboard";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Dashboard" }];
}

export default function OwnerDashboardRoute() {
  const { t } = useI18n();

  return (
    <Page
      title={t("dashboard.owner.title")}
      description={t("dashboard.owner.description")}
    >
      <OpsProvider store={ownerDashboardPageOps}>
        {({ components }) => components.ownerDashboard}
      </OpsProvider>
    </Page>
  );
}
