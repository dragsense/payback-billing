import type { IStaffDashboardStats } from "@payback-billing/contracts";
import { CreditCard, Package, Receipt, Users, Wallet } from "lucide-react";
import { CardPanel } from "~/components/layout-ui";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";

export function StaffDashboardView({
  data,
  isPending,
  isError,
  error,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const stats = data as IStaffDashboardStats | undefined;
  const upcomingRenewals = stats?.upcomingRenewals ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("dashboard.loadFailed")
        : null;

  const kpis = [
    {
      label: t("dashboard.staff.kpis.totalClients"),
      value: stats?.totalClients ?? 0,
      icon: Users,
      tone: "from-teal-500/15 to-transparent",
    },
    {
      label: t("dashboard.staff.kpis.activeClientSubscriptions"),
      value: stats?.activeClientSubscriptions ?? 0,
      icon: CreditCard,
      tone: "from-sky-500/15 to-transparent",
    },
    {
      label: t("dashboard.staff.kpis.pendingBillings"),
      value: stats?.pendingBillings ?? 0,
      icon: Receipt,
      tone: "from-rose-500/15 to-transparent",
    },
    {
      label: t("dashboard.staff.kpis.lowStockProducts"),
      value: stats?.lowStockProducts ?? 0,
      icon: Package,
      tone: "from-amber-500/15 to-transparent",
    },
    {
      label: t("dashboard.staff.kpis.collectedAmount"),
      value: stats?.collectedAmount ?? 0,
      icon: Wallet,
      tone: "from-emerald-500/15 to-transparent",
    },
  ];

  return (
    <>
      {isPending && !stats ? (
        <p className="text-sm text-muted-foreground">
          {t("dashboard.loading")}
        </p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      {stats ? (
        <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`relative overflow-hidden rounded-xl border bg-gradient-to-br p-4 shadow-sm ${kpi.tone}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    {kpi.label}
                  </p>
                  <p className="mt-1 font-heading text-2xl font-semibold tracking-tight">
                    {kpi.value}
                  </p>
                </div>
                <Icon className="size-5 text-muted-foreground/80" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <CardPanel title={t("dashboard.staff.sections.upcomingRenewals")}>
          {upcomingRenewals.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("dashboard.staff.empty.renewals")}
            </p>
          ) : (
            <div className="space-y-2">
              {upcomingRenewals.map((renewal) => (
                <div
                  key={renewal.id}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm"
                >
                  <span className="truncate font-medium">
                    {renewal.clientName}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {renewal.planTitle}
                    {renewal.accessUntil
                      ? ` · ${formatDate(renewal.accessUntil)}`
                      : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardPanel>
      </div>
        </>
      ) : null}
    </>
  );
}
