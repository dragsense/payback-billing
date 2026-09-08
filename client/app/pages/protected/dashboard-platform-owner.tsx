import type { IPlatformOwnerDashboardStats } from "@payback-billing/contracts";
import {
  DateRangePicker,
  type DateRangeValue,
} from "~/components/form-ui/date-picker";
import { platformOwnerDashboardPageOps } from "~/features/dashboard";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Dashboard" }];
}

function toDateOnly(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function toDateOnlyString(date: Date | undefined): string | undefined {
  if (!date) return undefined;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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

  const rangeValue: DateRangeValue = {
    from: toDateOnly(
      typeof params.from === "string" ? params.from : stats?.dateRange.from,
    ),
    to: toDateOnly(
      typeof params.to === "string" ? params.to : stats?.dateRange.to,
    ),
  };

  return (
    <Page
      title={t("dashboard.title")}
      description={t("dashboard.description")}
      actions={
        <DateRangePicker
          value={rangeValue}
          onChange={(range) =>
            setParams({
              ...params,
              from: toDateOnlyString(range?.from),
              to: toDateOnlyString(range?.to),
            })
          }
          placeholder={t("dashboard.range.label")}
        />
      }
    >
      <OpsProvider store={platformOwnerDashboardPageOps}>
        {({ components }) => components.platformOwnerDashboard}
      </OpsProvider>
    </Page>
  );
}
