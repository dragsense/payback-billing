import {
  EBillingStatus,
  type IPlatformOwnerDashboardStats,
} from "@payback-billing/contracts";
import { Building2, CreditCard, Plug, Receipt } from "lucide-react";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { cn } from "~/lib/utils";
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

export function PlatformOwnerDashboardView({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const stats = data as IPlatformOwnerDashboardStats | undefined;
  const overview = stats?.overview;
  const growth = stats?.businessGrowth ?? [];
  const distribution = stats?.subscriptionDistribution ?? [];
  const billingMix = stats?.billingStatusMix ?? [];
  const maxGrowth = Math.max(1, ...growth.map((g) => g.businesses));
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("dashboard.loadFailed")
        : null;

  const kpis = [
    {
      label: t("dashboard.kpis.activeBusinesses"),
      value: overview?.activeBusinesses ?? 0,
      hint: t("dashboard.kpis.activeBusinessesHint"),
      icon: Building2,
      tone: "from-teal-500/15 to-transparent",
    },
    {
      label: t("dashboard.kpis.paidRevenue"),
      value: formatMoney(overview?.paidRevenue ?? 0, intlLocale),
      hint: t("dashboard.kpis.paidRevenueHint"),
      icon: CreditCard,
      tone: "from-amber-500/15 to-transparent",
    },
    {
      label: t("dashboard.kpis.pendingBillings"),
      value: overview?.pendingBillings ?? 0,
      hint: t("dashboard.kpis.pendingBillingsHint"),
      icon: Receipt,
      tone: "from-rose-500/15 to-transparent",
    },
    {
      label: t("dashboard.kpis.integrated"),
      value: overview?.integratedBusinesses ?? 0,
      hint: t("dashboard.kpis.integratedHint"),
      icon: Plug,
      tone: "from-sky-500/15 to-transparent",
    },
  ];

  return (
    <Page
      title={t("dashboard.title")}
      description={t("dashboard.description")}
      actions={
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const from = (
              form.elements.namedItem("from") as HTMLInputElement
            ).value;
            const to = (form.elements.namedItem("to") as HTMLInputElement)
              .value;
            setParams({
              ...params,
              from: from || undefined,
              to: to || undefined,
            });
          }}
        >
          <div className="grid gap-1">
            <Label htmlFor="dash-from" className="text-xs">
              {t("dashboard.range.from")}
            </Label>
            <Input
              id="dash-from"
              name="from"
              type="date"
              className="h-9 w-[140px]"
              defaultValue={
                typeof params.from === "string"
                  ? params.from
                  : (stats?.dateRange.from ?? "")
              }
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="dash-to" className="text-xs">
              {t("dashboard.range.to")}
            </Label>
            <Input
              id="dash-to"
              name="to"
              type="date"
              className="h-9 w-[140px]"
              defaultValue={
                typeof params.to === "string"
                  ? params.to
                  : (stats?.dateRange.to ?? "")
              }
            />
          </div>
          <Button type="submit" size="sm" className="h-9">
            {t("dashboard.range.apply")}
          </Button>
        </form>
      }
    >
      {isPending && !stats ? (
        <p className="text-sm text-muted-foreground">
          {t("dashboard.loading")}
        </p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="mb-2 text-xs text-muted-foreground">
        {stats?.dateRange
          ? `${stats.dateRange.from} → ${stats.dateRange.to}${
              stats.dateRange.isDefault ? t("dashboard.range.lastDays") : ""
            }`
          : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={cn(
                "relative overflow-hidden rounded-xl border bg-gradient-to-br p-4 shadow-sm",
                kpi.tone,
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    {kpi.label}
                  </p>
                  <p className="mt-1 font-heading text-2xl font-semibold tracking-tight">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {kpi.hint}
                  </p>
                </div>
                <Icon className="size-5 text-muted-foreground/80" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <CardPanel
          title={t("dashboard.sections.businessGrowth")}
          description={t("dashboard.sections.businessGrowthHint")}
        >
          {growth.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("dashboard.empty.growth")}
            </p>
          ) : (
            <div className="flex h-40 items-end gap-1">
              {growth.map((point) => (
                <div
                  key={point.period}
                  className="group relative flex min-w-0 flex-1 flex-col items-center justify-end"
                  title={`${point.period}: ${point.businesses}`}
                >
                  <div
                    className="w-full rounded-t bg-teal-600/80 transition-all group-hover:bg-teal-600"
                    style={{
                      height: `${Math.max(8, (point.businesses / maxGrowth) * 100)}%`,
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </CardPanel>

        <CardPanel
          title={t("dashboard.sections.planMix")}
          description={t("dashboard.sections.planMixHint")}
        >
          {distribution.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("dashboard.empty.plans")}
            </p>
          ) : (
            <div className="space-y-3">
              {distribution.map((row) => (
                <div key={row.subscriptionTitle} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 truncate font-medium">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: row.color || "var(--primary)",
                        }}
                      />
                      {row.subscriptionTitle}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {row.count} · {formatMoney(row.revenue, intlLocale)}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-foreground/70"
                      style={{
                        width: `${Math.min(
                          100,
                          (row.count /
                            Math.max(
                              1,
                              distribution.reduce((s, d) => s + d.count, 0),
                            )) *
                            100,
                        )}%`,
                        backgroundColor: row.color || undefined,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardPanel>

        <CardPanel
          title={t("dashboard.sections.billingStatus")}
          description={t("dashboard.sections.billingStatusHint")}
          className="lg:col-span-2"
        >
          {billingMix.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("dashboard.empty.billings")}
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {billingMix.map((row) => (
                <div
                  key={row.status}
                  className="rounded-lg border bg-muted/30 px-3 py-2"
                >
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {BILLING_STATUS_KEYS[row.status]
                      ? t(BILLING_STATUS_KEYS[row.status])
                      : row.status.replaceAll("_", " ")}
                  </p>
                  <p className="mt-1 text-lg font-semibold">{row.count}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatMoney(row.amount, intlLocale)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardPanel>
      </div>
    </Page>
  );
}
