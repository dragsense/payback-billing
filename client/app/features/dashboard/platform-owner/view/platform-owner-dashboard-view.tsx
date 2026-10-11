import type { IPlatformOwnerDashboardStats } from "@payback-billing/contracts";
import {
  ArrowDown,
  Building2,
  CreditCard,
  Layers,
  LineChart,
  Plug,
} from "lucide-react";
import { CardPanel, EmptyState, StatCard, Money } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { formatMoney, formatMoneyCompact } from "~/features/billings/format";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import { RevenueTrendChart } from "../../business/view/revenue-trend-chart";
import { AreaChart, type AreaChartPoint } from "../../shared/area-chart";
import { scrollToSection } from "../../shared/scroll";
import { Meter, VIZ_VARS } from "../../shared/viz";

/** Plans that get their own bar; the rest are summed into one line. */
const TOP_PLANS = 6;

/** Anchor for the "Business at a glance" jump button. */
const GLANCE_ID = "platform-at-a-glance";

function percent(part: number, whole: number): number {
  return whole > 0 ? (part / whole) * 100 : 0;
}

export function PlatformOwnerDashboardView({
  data,
  isPending,
  isError,
  error,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const { formatDate } = useDateFormat();
  const stats = data as IPlatformOwnerDashboardStats | undefined;
  const overview = stats?.overview;
  const glance = stats?.glance;
  const growth = stats?.businessGrowth ?? [];
  const distribution = stats?.subscriptionDistribution ?? [];
  const timeline = stats?.revenueTimeline?.points ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("dashboard.loadFailed")
        : null;

  // The server filters every amount to the currency picked in the header.
  const currency = stats?.currency;
  const money = (value: number) => formatMoney(value, currency, intlLocale);
  /** On the page: shortened when large, the exact figure on hover. */
  const amount = (value: number) => <Money value={value} currency={currency} />;
  const moneyCompact = (value: number) =>
    formatMoneyCompact(value, currency, intlLocale);

  const totalBillings = overview?.totalBillings ?? 0;
  const successRate = percent(overview?.paidBillings ?? 0, totalBillings);
  const pendingRate = percent(overview?.pendingBillings ?? 0, totalBillings);

  // The top row is the platform's current standing — not the date range.
  const kpis = [
    {
      label: t("dashboard.glance.totalBusinesses"),
      value: glance?.totalBusinesses ?? 0,
      hint: t("dashboard.glance.businessesHint", {
        active: glance?.activeBusinesses ?? 0,
        inactive: glance?.inactiveBusinesses ?? 0,
      }),
      icon: Building2,
      tone: "teal" as const,
    },
    {
      label: t("dashboard.glance.activeSubscriptions"),
      value: glance?.activeSubscriptions ?? 0,
      hint: t("dashboard.glance.subscriptionsHint", {
        without: glance?.unsubscribedBusinesses ?? 0,
      }),
      icon: CreditCard,
      tone: "amber" as const,
    },
    {
      label: t("dashboard.glance.totalPlans"),
      value: glance?.totalPlans ?? 0,
      hint: t("dashboard.glance.plansHint", {
        used: distribution.length,
        disabled: glance?.disabledPlans ?? 0,
      }),
      icon: Layers,
      tone: "violet" as const,
    },
    {
      label: t("dashboard.kpis.integrated"),
      value: overview?.integratedBusinesses ?? 0,
      hint: t("dashboard.kpis.integrationsHint", {
        configured: overview?.configuredIntegrations ?? 0,
      }),
      icon: Plug,
      tone: "blue" as const,
    },
  ];

  let runningTotal = 0;
  const growthPoints: AreaChartPoint[] = growth.map((point) => {
    const date = new Date(`${point.period}T00:00:00Z`);
    runningTotal += point.businesses;
    return {
      key: point.period,
      label: new Intl.DateTimeFormat(intlLocale, {
        timeZone: "UTC",
        month: "short",
        day: "numeric",
      }).format(date),
      title: formatDate(point.period),
      value: runningTotal,
      added: point.businesses,
    };
  });

  // The server sends plans busiest first. Only the top few get a bar; the
  // rest are summed into one line, so fifty plans read as well as five.
  const topPlans = distribution.slice(0, TOP_PLANS);
  const restPlans = distribution.slice(TOP_PLANS);
  const restBusinesses = restPlans.reduce((sum, row) => sum + row.count, 0);
  const planMax = Math.max(1, ...topPlans.map((row) => row.count));

  return (
    <div className={VIZ_VARS}>
      {isPending && !stats ? (
        <p className="text-sm text-muted-foreground">
          {t("dashboard.loading")}
        </p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {stats?.dateRange
            ? `${formatDate(stats.dateRange.from)} → ${formatDate(stats.dateRange.to)}${
                stats.dateRange.isDefault ? t("dashboard.range.lastDays") : ""
              }`
            : null}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={(event) =>
            scrollToSection(event.currentTarget, GLANCE_ID)
          }
        >
          {t("dashboard.business.sections.glance")}
          <ArrowDown className="size-3.5" />
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <CardPanel
          title={t("dashboard.business.sections.revenueTrend")}
          description={t(
            stats?.revenueTimeline?.granularity === "month"
              ? "dashboard.business.sections.revenueTrendMonth"
              : "dashboard.business.sections.revenueTrendDay",
          )}
          className="lg:col-span-2"
        >
          {timeline.some((point) => point.total > 0) ? (
            <RevenueTrendChart
              points={timeline}
              granularity={stats?.revenueTimeline?.granularity ?? "day"}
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
                  paid: overview?.paidBillings ?? 0,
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
            <div className="space-y-2 border-t pt-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span>{t("dashboard.kpis.totalRevenue")}</span>
                <span className="font-semibold tabular-nums">
                  {amount(overview?.billedAmount ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>{t("dashboard.kpis.paidRevenue")}</span>
                <span className="font-semibold tabular-nums">
                  {amount(overview?.paidRevenue ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>
                  {t("dashboard.business.billing.pending")} (
                  {overview?.pendingBillings ?? 0})
                </span>
                <span className="font-semibold tabular-nums">
                  {amount(overview?.pendingAmount ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>
                  {t("dashboard.business.billing.overdue")} (
                  {overview?.overdueBillings ?? 0})
                </span>
                <span className="font-semibold tabular-nums">
                  {amount(overview?.overdueAmount ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>{t("dashboard.business.performance.avgBilling")}</span>
                <span className="font-semibold tabular-nums">
                  {amount(overview?.averageAmount ?? 0)}
                </span>
              </div>
            </div>
          </div>
        </CardPanel>
      </div>

      {/* Still the date range: how many businesses joined, as a running total. */}
      <CardPanel
        className="mt-4"
        title={t("dashboard.sections.businessGrowth")}
        description={t("dashboard.sections.businessGrowthTotalHint", {
          count: runningTotal,
        })}
      >
        {growthPoints.length === 0 ? (
          <EmptyState bare icon={Building2} title={t("dashboard.empty.growth")} />
        ) : (
          <AreaChart
            points={growthPoints}
            totalLabel={t("dashboard.glance.joinedSoFar")}
            addedLabel={t("dashboard.glance.newBusinesses")}
          />
        )}
      </CardPanel>

      {/* Where the platform stands today — the date range does not apply. */}
      <section id={GLANCE_ID} className="mt-8 space-y-3">
        <div>
          <h2 className="text-sm font-semibold">
            {t("dashboard.business.sections.glance")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("dashboard.business.sections.glanceHint")}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((kpi) => (
            <StatCard
              key={kpi.label}
              icon={kpi.icon}
              tone={kpi.tone}
              label={kpi.label}
              value={kpi.value}
              hint={kpi.hint}
            />
          ))}
        </div>

        <CardPanel
          title={t("dashboard.sections.topPlans")}
          description={t("dashboard.sections.planBusinessesHint")}
        >
          {topPlans.length === 0 ? (
            <EmptyState bare icon={Layers} title={t("dashboard.empty.plans")} />
          ) : (
            <>
              <ul className="space-y-2.5">
                {topPlans.map((row) => (
                  <li
                    key={row.subscriptionTitle}
                    className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm"
                  >
                    <span className="truncate font-medium">
                      {row.subscriptionTitle}
                    </span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full transition-[width]"
                        style={{
                          width: `${Math.max(2, (row.count / planMax) * 100)}%`,
                          backgroundColor: "var(--viz-billed)",
                        }}
                      />
                    </span>
                    <span className="text-end font-semibold tabular-nums">
                      {row.count}
                    </span>
                  </li>
                ))}
              </ul>
              {restPlans.length > 0 ? (
                <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">
                  {t("dashboard.sections.morePlans", {
                    plans: restPlans.length,
                    businesses: restBusinesses,
                  })}
                </p>
              ) : null}
            </>
          )}
        </CardPanel>
      </section>
    </div>
  );
}
