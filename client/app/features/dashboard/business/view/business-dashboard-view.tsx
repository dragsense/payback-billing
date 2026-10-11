import {
  EBillingStatus,
  type IBusinessDashboardStats,
  type IStaffDashboardStats,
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

  Money,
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
import {
  InsightPanels,
  PayablesGlance,
  PerformanceInsights,
  StockGlance,
} from "./business-insights";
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
  // Staff see a block only with the permission for its data; the server sends
  // the verdicts (and empties what is off). Everyone else sees every block.
  const sections = staff
    ? (stats as Partial<IStaffDashboardStats>).sections
    : undefined;
  const show = {
    billings: sections?.billings ?? true,
    collections: sections?.collections ?? true,
    renewals: sections?.renewals ?? true,
    sales: sections?.sales ?? true,
  };
  // Stock needs no flag here: the server sends no `inventory` to a reader who
  // may not see it, and none at all while the business keeps no stock.
  const showsAnything =
    show.billings ||
    show.collections ||
    show.renewals ||
    Boolean(stats.insights?.inventory);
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
  /** On the page: shortened when large, the exact figure on hover. */
  const amount = (value: number) => <Money value={value} currency={currency} />;
  /** For the tiles, which shorten everything from a thousand up. */
  const amountCompact = (value: number) => (
    <Money value={value} currency={currency} threshold={1000} />
  );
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

      {staff && !showsAnything ? (
        <EmptyState
          icon={LineChart}
          title={t("dashboard.staff.empty.title")}
          description={t("dashboard.staff.empty.description")}
        />
      ) : null}

      {/* Billing in the selected range */}
      <div
        className={cn(
          "grid gap-3 sm:grid-cols-2 xl:grid-cols-4",
          !show.billings && !show.collections && "hidden",
        )}
      >
        {show.collections ? (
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
          value={amount(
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
        ) : null}

        {show.billings ? (
        <>
        <StatCard
          variant="plain"
          icon={Clock}
          tone="amber"
          label={t("dashboard.business.billing.pending")}
          value={amountCompact(totals?.pendingAmount ?? 0)}
          hint={t("dashboard.business.billing.pendingHint", {
            count: totals?.pendingCount ?? 0,
          })}
        />
        <StatCard
          variant="plain"
          icon={AlertTriangle}
          tone="red"
          label={t("dashboard.business.billing.overdue")}
          value={amountCompact(totals?.overdueAmount ?? 0)}
          hint={t("dashboard.business.billing.overdueHint", {
            count: totals?.overdueCount ?? 0,
          })}
        />
        </>
        ) : null}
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
                {amount(overview.paidRevenueThisMonth)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span>{t("dashboard.business.performance.avgBilling")}</span>
              <span className="font-semibold tabular-nums">
                {amount(totals?.averageAmount ?? 0)}
              </span>
            </div>
            <PerformanceInsights
              insights={stats.insights}
              currency={currency}
              billedAmount={totals?.totalAmount ?? 0}
              staffPay={stats.staffPay}
            />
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

      {/* Stock now, and what is waiting on someone — only with inventory on. */}
      <StockGlance inventory={stats.insights?.inventory} />
      <PayablesGlance payables={stats.insights?.payables} />

      {/* Staff have no "at a glance" section above, so this row gets its own heading. */}
      {staff && (show.billings || show.renewals) ? (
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
        {show.billings ? (
        <>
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
                        {<Money value={row.amount} currency={row.currency ?? currency} />}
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
        </>
        ) : null}

        {show.renewals ? (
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
        ) : null}
      </div>

      {/* Who and what sold in the range, and how stock moved. */}
      <InsightPanels
        insights={stats.insights}
        currency={currency}
        showSales={show.sales}
      />
    </div>
  );
}
