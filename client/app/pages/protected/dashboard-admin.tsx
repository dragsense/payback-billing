import type { IBusinessDashboardStats } from "@payback-billing/contracts";
import { businessDashboardPageOps } from "~/features/dashboard";
import { DashboardFilters } from "~/features/dashboard/shared/dashboard-filters";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Dashboard" }];
}

export default function AdminDashboardRoute() {
  const { t } = useI18n();
  const dashOp = useOp(businessDashboardPageOps, "businessDashboard");
  const params = dashOp.kind === "query" ? dashOp.params : {};
  const setParams =
    dashOp.kind === "query" ? dashOp.setParams : () => undefined;
  const stats =
    dashOp.kind === "query"
      ? (dashOp.data as IBusinessDashboardStats | undefined)
      : undefined;

  return (
    <Page
      title={t("dashboard.business.title")}
      description={t("dashboard.business.description")}
      actions={
        <DashboardFilters
          params={params}
          setParams={setParams}
          applied={stats}
        />
      }
    >
      <OpsProvider store={businessDashboardPageOps}>
        {({ components }) => components.businessDashboard}
      </OpsProvider>
    </Page>
  );
}
