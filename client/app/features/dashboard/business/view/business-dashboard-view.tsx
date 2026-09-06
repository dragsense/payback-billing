import {
  EBillingStatus,
  type IBusinessDashboardStats,
} from "@payback-billing/contracts";
import {
  AlertTriangle,
  CreditCard,
  Package,
  Receipt,
  Users,
  UserSquare2,
} from "lucide-react";
import { CardPanel } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import type { TranslationKey } from "~/locales";
import type { QueryOpComponentProps } from "~/ops";

const BILLING_STATUS_KEYS: Record<EBillingStatus, TranslationKey> = {
  [EBillingStatus.PENDING]: "billings.status.pending",
  [EBillingStatus.PAID]: "billings.status.paid",
  [EBillingStatus.PARTIALLY_PAID]: "billings.status.partiallyPaid",
  [EBillingStatus.OVERDUE]: "billings.status.overdue",
  [EBillingStatus.CANCELLED]: "billings.status.cancelled",
  [EBillingStatus.REFUNDED]: "billings.status.refunded",
  [EBillingStatus.FAILED]: "billings.status.failed",
};

function formatMoney(value: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function BusinessDashboardView({
  data,
  isPending,
  isError,
  error,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const stats = data as IBusinessDashboardStats | undefined;
  const overview = stats?.overview;
  const recentBillings = stats?.recentBillings ?? [];
  const upcomingRenewals = stats?.upcomingRenewals ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("dashboard.loadFailed")
        : null;

  const kpis = [
    {
      label: t("dashboard.business.kpis.totalClients"),
      value: overview?.totalClients ?? 0,
      icon: Users,
      tone: "from-teal-500/15 to-transparent",
    },
    {
      label: t("dashboard.business.kpis.activeClientSubscriptions"),
      value: overview?.activeClientSubscriptions ?? 0,
      icon: CreditCard,
      tone: "from-sky-500/15 to-transparent",
    },
    {
      label: t("dashboard.business.kpis.totalStaff"),
      value: overview?.totalStaff ?? 0,
      icon: UserSquare2,
      tone: "from-violet-500/15 to-transparent",
    },
    {
      label: t("dashboard.business.kpis.lowStockProducts"),
      value: overview?.lowStockProducts ?? 0,
      icon: Package,
      tone: "from-amber-500/15 to-transparent",
    },
    {
      label: t("dashboard.business.kpis.pendingBillings"),
      value: overview?.pendingBillings ?? 0,
      icon: Receipt,
      tone: "from-rose-500/15 to-transparent",
    },
    {
      label: t("dashboard.business.kpis.paidRevenueThisMonth"),
      value: formatMoney(overview?.paidRevenueThisMonth ?? 0, intlLocale),
      icon: AlertTriangle,
      tone: "from-emerald-500/15 to-transparent",
    },
  ];

  return (
    <Page
      title={t("dashboard.business.title")}
      description={t("dashboard.business.description")}
    >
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
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <CardPanel title={t("dashboard.business.sections.recentBillings")}>
          {recentBillings.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("dashboard.business.empty.billings")}
            </p>
          ) : (
            <div className="space-y-2">
              {recentBillings.map((billing) => (
                <div
                  key={billing.id}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm"
                >
                  <span className="truncate font-medium">
                    {billing.title}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {formatMoney(billing.amount, intlLocale)} ·{" "}
                    {BILLING_STATUS_KEYS[billing.status as EBillingStatus]
                      ? t(
                          BILLING_STATUS_KEYS[billing.status as EBillingStatus],
                        )
                      : billing.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardPanel>

        <CardPanel title={t("dashboard.business.sections.upcomingRenewals")}>
          {upcomingRenewals.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("dashboard.business.empty.renewals")}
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
                      ? ` · ${new Date(renewal.accessUntil).toLocaleDateString(intlLocale)}`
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
    </Page>
  );
}
