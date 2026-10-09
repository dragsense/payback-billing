import type { IStaffDashboardStats } from "@payback-billing/contracts";
import { staffDashboardPageOps } from "~/features/dashboard";
import { DashboardFilters } from "~/features/dashboard/shared/dashboard-filters";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Dashboard" }];
}

export default function StaffDashboardRoute() {
  const { t } = useI18n();
  const dashOp = useOp(staffDashboardPageOps, "staffDashboard");
  const params = dashOp.kind === "query" ? dashOp.params : {};
  const setParams =
    dashOp.kind === "query" ? dashOp.setParams : () => undefined;
  const stats =
    dashOp.kind === "query"
      ? (dashOp.data as IStaffDashboardStats | undefined)
      : undefined;

  return (
    <Page
      title={t("dashboard.staff.title")}
      description={t("dashboard.staff.description")}
      actions={
        <DashboardFilters
          params={params}
          setParams={setParams}
          applied={stats}
        />
      }
    >
      <OpsProvider store={staffDashboardPageOps}>
        {({ components }) => components.staffDashboard}
      </OpsProvider>
    </Page>
  );
}
