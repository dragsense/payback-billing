import { clientDashboardPageOps } from "~/features/dashboard";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Dashboard" }];
}

export default function ClientDashboardRoute() {
  const { t } = useI18n();

  return (
    <Page
      title={t("dashboard.client.title")}
      description={t("dashboard.client.description")}
    >
      <OpsProvider store={clientDashboardPageOps}>
        {({ components }) => components.clientDashboard}
      </OpsProvider>
    </Page>
  );
}
