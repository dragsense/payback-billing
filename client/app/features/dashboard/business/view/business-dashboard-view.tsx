import {
  EBillingStatus,
  type IBusinessDashboardStats,
} from "@payback-billing/contracts";
import {
  AlertTriangle,
  ArrowDown,
  CalendarClock,
  CircleAlert,
  Clock,
  CreditCard,
  LineChart,
  Package,
  Layers,
  Users,
  UserSquare2,
  Wallet,
} from "lucide-react";
import {
  CardPanel,
  EmptyState,
  StatCard,
  StatSkeleton,
} from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  BILLING_STATUS_KEYS,
  BILLING_STATUS_VARIANTS,
  formatMoney,
  formatMoneyCompact,
} from "~/features/billings/format";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import type { QueryOpComponentProps } from "~/ops";
import { scrollToSection } from "../../shared/scroll";
import { BillingStatusMix, Meter, VIZ_VARS } from "../../shared/viz";
import { RevenueTrendChart } from "./revenue-trend-chart";

/** Anchor for the "Business at a glance" jump button. */
const GLANCE_ID = "business-at-a-glance";

function percent(part: number, whole: number): number {
  return whole > 0 ? (part / whole) * 100 : 0;
}

export function BusinessDashboardView({
  data,
  isPending,
  isError,
  error,
  staff = false,
}: QueryOpComponentProps & {
  /** Staff variant: no business revenue; their own collections lead. */
  staff?: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const { formatDate } = useDateFormat();

  const stats = data as IBusinessDashboardStats | undefined;
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("dashboard.loadFailed")
        : null;

  if (!stats) {
    return (
      <>
        {errorMessage ? (
          <p className="text-sm text-destructive">{errorMessage}</p>
        ) : null}
        {isPending ? (
          <div className="space-y-4" aria-label={t("dashboard.loading")}>
            <StatSkeleton count={4} />
            <StatSkeleton count={4} />
          </div>
        ) : null}
      </>
    );
  }

  const { overview, recentBillings, upcomingRenewals } = stats;
  // Optional reads: a cached response from before this layout may lack them.
  const billing = stats.billing;
  const currencyTotals = stats.currencyTotals ?? [];
  const statusMix = stats.statusMix ?? [];
  const totalBillings = billing?.totalBillings ?? 0;

  // Amounts never mix currencies: the server filters every money figure to
  // the one picked in the page header and reports which it used.
  const currency = stats.currency;
  const totals = currencyTotals.find((row) => row.currency === currency);
  const money = (value: number) => formatMoney(value, currency, intlLocale);
  const moneyCompact = (value: number) =>
    formatMoneyCompact(value, currency, intlLocale);

  const trendPoints = (stats.revenueTimeline?.points ?? []).filter(
    (point) => point.currency === currency,
  );
  const granularity = stats.revenueTimeline?.granularity ?? "day";

  const collectionRate = percent(
    totals?.paidAmount ?? 0,
    totals?.totalAmount ?? 0,
  );
  const successRate = billing?.paymentSuccessRate ?? 0;
  const pendingRate = percent(billing?.pendingBillings ?? 0, totalBillings);
  const engagementRate = percent(
    overview.activeClients ?? 0,
    overview.totalClients,
  );
  const alert =
    totalBillings > 0 && (billing?.paidBillings ?? 0) === 0
      ? t("dashboard.business.performance.alertNoPayments")
      : pendingRate > 50
        ? t("dashboard.business.performance.alertPending", {
            rate: pendingRate.toFixed(0),
          })
        : null;

  return (
    <div className={cn("space-y-6", VIZ_VARS)}>
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {stats.dateRange
            ? `${formatDate(stats.dateRange.from)} → ${formatDate(stats.dateRange.to)}${
                stats.dateRange.isDefault ? t("dashboard.range.lastDays") : ""
              }`
            : null}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={staff ? "hidden" : undefined}
          onClick={(event) =>
            scrollToSection(event.currentTarget, GLANCE_ID)
          }
        >
          {t("dashboard.business.sections.glance")}
          <ArrowDown className="size-3.5" />
        </Button>
      </div>

      {/* Billing in the selected range */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
<StatCard
          variant="plain"
          size="lead"
          className="sm:col-span-2"
          icon={Wallet}
          tone="green"
          label={
            staff
              ? t("dashboard.staff.kpis.collectedAmount")
              : t("dashboard.business.billing.collected")
          }
          value={money(
            staff
              ? ((stats as { collectedAmount?: number }).collectedAmount ?? 0)
              : (totals?.paidAmount ?? 0),
          )}
          hint={
            staff
              ? t("dashboard.staff.kpis.collectedAmountHint")
              : t("dashboard.business.billing.collectedOf", {
                  total: money(totals?.totalAmount ?? 0),
                  count: totals?.totalCount ?? 0,
                })
          }
        >
          {/* The collection rate compares business revenue — not shown to staff. */}
          {staff ? null : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {t("dashboard.business.billing.collectionRate")}
                </span>
                <span className="font-medium tabular-nums">
                  {collectionRate.toFixed(1)}%
                </span>
              </div>
              <Meter value={collectionRate} color="var(--viz-collected)" />
            </div>
          )}
        </StatCard>

        <StatCard
          variant="plain"
          icon={Clock}
          tone="amber"
          label={t("dashboard.business.billing.pending")}
          value={moneyCompact(totals?.pendingAmount ?? 0)}
          hint={t("dashboard.business.billing.pendingHint", {
            count: totals?.pendingCount ?? 0,
          })}
        />
        <StatCard
          variant="plain"
          icon={AlertTriangle}
          tone="red"
          label={t("dashboard.business.billing.overdue")}
          value={moneyCompact(totals?.overdueAmount ?? 0)}
          hint={t("dashboard.business.billing.overdueHint", {
            count: totals?.overdueCount ?? 0,
          })}
        />
      </div>

      {/* Revenue trend and performance are the business's own numbers — not shown to staff. */}
      <div className={cn("grid gap-4 lg:grid-cols-3", staff && "hidden")}>
        <CardPanel
          title={t("dashboard.business.sections.revenueTrend")}
          description={t(
            granularity === "day"
              ? "dashboard.business.sections.revenueTrendDay"
              : "dashboard.business.sections.revenueTrendMonth",
          )}
          className="lg:col-span-2"
        >
          {totals ? (
            <RevenueTrendChart
              points={trendPoints}
              granularity={granularity}
              locale={intlLocale}
              billedLabel={t("dashboard.business.billing.billed")}
              collectedLabel={t("dashboard.business.billing.collected")}
              formatValue={money}
              formatAxis={moneyCompact}
            />
          ) : (
            <EmptyState
              bare
              icon={LineChart}
              title={t("dashboard.business.empty.range")}
              description={t("dashboard.business.empty.rangeHint")}
            />
          )}
        </CardPanel>

        <CardPanel title={t("dashboard.business.sections.performance")}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span>{t("dashboard.business.performance.successRate")}</span>
                <span className="font-semibold tabular-nums">
                  {successRate.toFixed(1)}%
                </span>
              </div>
              <Meter value={successRate} color="var(--viz-good)" />
              <p className="text-xs text-muted-foreground">
                {t("dashboard.business.performance.successRateHint", {
                  paid: billing?.paidBillings ?? 0,
                  total: totalBillings,
                })}
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span>{t("dashboard.business.performance.pendingRate")}</span>
                <span className="font-semibold tabular-nums">
                  {pendingRate.toFixed(1)}%
                </span>
              </div>
              <Meter value={pendingRate} color="var(--viz-warning)" />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span>
                  {t("dashboard.business.performance.clientEngagement")}
                </span>
                <span className="font-semibold tabular-nums">
                  {engagementRate.toFixed(1)}%
                </span>
              </div>
              <Meter value={engagementRate} color="var(--viz-billed)" />
              <p className="text-xs text-muted-foreground">
                {t("dashboard.business.performance.clientEngagementHint", {
                  active: overview.activeClients ?? 0,
                  total: overview.totalClients,
                })}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 border-t pt-3 text-sm">
              <span>{t("dashboard.business.kpis.paidRevenueThisMonth")}</span>
              <span className="font-semibold tabular-nums">
                {money(overview.paidRevenueThisMonth)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span>{t("dashboard.business.performance.avgBilling")}</span>
              <span className="font-semibold tabular-nums">
                {money(totals?.averageAmount ?? 0)}
              </span>
            </div>
            {alert ? (
              <p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                {alert}
              </p>
            ) : null}
          </div>
        </CardPanel>
      </div>

      {/* Current totals — the date range does not apply */}
      <section
        id={GLANCE_ID}
        className={cn("space-y-3", staff && "hidden")}
      >
        <div>
          <h2 className="text-sm font-semibold">
            {t("dashboard.business.sections.glance")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("dashboard.business.sections.glanceHint")}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            icon={Users}
            tone="teal"
            label={t("dashboard.business.kpis.totalClients")}
            value={overview.totalClients}
            hint={t("dashboard.business.kpis.clientsHint", {
              active: overview.activeClients ?? 0,
              inactive: Math.max(
                0,
                overview.totalClients - (overview.activeClients ?? 0),
              ),
            })}
          />
          <StatCard
            icon={CreditCard}
            tone="green"
            label={t("dashboard.business.kpis.activeClientSubscriptions")}
            value={overview.activeClientSubscriptions}
            hint={t("dashboard.business.kpis.subscriptionsHint", {
              without: overview.unsubscribedClients ?? 0,
            })}
          />
          <StatCard
            icon={UserSquare2}
            tone="violet"
            label={t("dashboard.business.kpis.totalStaff")}
            value={overview.totalStaff}
          />
          <StatCard
            icon={Package}
            tone="amber"
            label={t("dashboard.business.kpis.lowStockProducts")}
            value={overview.lowStockProducts}
          />
          <StatCard
            icon={Layers}
            tone="blue"
            label={t("dashboard.business.kpis.totalPlans")}
            value={overview.totalPlans ?? 0}
            hint={t("dashboard.business.kpis.plansHint", {
              used: overview.plansInUse ?? 0,
              disabled: overview.disabledPlans ?? 0,
            })}
          />
          <StatCard
            icon={CircleAlert}
            tone="red"
            label={t("dashboard.business.kpis.overdueBillings")}
            value={overview.overdueBillings ?? 0}
            hint={t("dashboard.business.kpis.overdueBillingsHint")}
          />
        </div>
      </section>

      {/* Staff have no "at a glance" section above, so this row gets its own heading. */}
      {staff ? (
        <div>
          <h2 className="text-sm font-semibold">
            {t("dashboard.staff.sections.activity")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("dashboard.staff.sections.activityHint")}
          </p>
        </div>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-3">
        <CardPanel
          title={t("dashboard.business.sections.statusMix")}
          description={t("dashboard.business.sections.statusMixHint")}
        >
          <BillingStatusMix
            rows={statusMix}
            emptyText={t("dashboard.business.empty.range")}
          />
        </CardPanel>

        <CardPanel title={t("dashboard.business.sections.recentBillings")}>
          {recentBillings.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("dashboard.business.empty.billings")}
            </p>
          ) : (
            <ul className="divide-y">
              {recentBillings.map((row) => {
                const status = row.status as EBillingStatus;
                return (
                  <li
                    key={row.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {row.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(row.dueDate)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-sm font-medium tabular-nums">
                        {formatMoney(
                          row.amount,
                          row.currency ?? currency,
                          intlLocale,
                        )}
                      </span>
                      <Badge
                        variant={BILLING_STATUS_VARIANTS[status] ?? "secondary"}
                      >
                        {BILLING_STATUS_KEYS[status]
                          ? t(BILLING_STATUS_KEYS[status])
                          : row.status.replaceAll("_", " ")}
                      </Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardPanel>

        <CardPanel title={t("dashboard.business.sections.upcomingRenewals")}>
          {upcomingRenewals.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("dashboard.business.empty.renewals")}
            </p>
          ) : (
            <ul className="divide-y">
              {upcomingRenewals.map((renewal) => (
                <li
                  key={renewal.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {renewal.clientName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {renewal.planTitle}
                    </p>
                  </div>
                  {renewal.accessUntil ? (
                    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarClock className="size-3.5" />
                      {formatDate(renewal.accessUntil)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardPanel>
      </div>
    </div>
  );
}
