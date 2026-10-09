import type { IPlatformOwnerDashboardStats } from "@payback-billing/contracts";
import { platformOwnerDashboardPageOps } from "~/features/dashboard";
import { DashboardFilters } from "~/features/dashboard/shared/dashboard-filters";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Dashboard" }];
}

export default function PlatformOwnerDashboardRoute() {
  const { t } = useI18n();
  const dashOp = useOp(platformOwnerDashboardPageOps, "platformOwnerDashboard");
  const params = dashOp.kind === "query" ? dashOp.params : {};
  const setParams =
    dashOp.kind === "query" ? dashOp.setParams : () => undefined;
  const stats =
    dashOp.kind === "query"
      ? (dashOp.data as IPlatformOwnerDashboardStats | undefined)
      : undefined;

  return (
    <Page
      title={t("dashboard.title")}
      description={t("dashboard.description")}
      actions={
        <DashboardFilters
          params={params}
          setParams={setParams}
          applied={stats}
        />
      }
    >
      <OpsProvider store={platformOwnerDashboardPageOps}>
        {({ components }) => components.platformOwnerDashboard}
      </OpsProvider>
    </Page>
  );
}
