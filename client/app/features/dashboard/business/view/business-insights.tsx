import type { ReactNode } from "react";
import type { IBusinessDashboardStats } from "@payback-billing/contracts";
import { AlertTriangle } from "lucide-react";
import { Money } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { Meter } from "../../shared/viz";

type TInsights = NonNullable<IBusinessDashboardStats["insights"]>;

function PanelRow({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span>{label}</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </div>
  );
}

/**
 * Rows for the performance panel: how the range compares with the one before
 * it, what its product sales earned, and what came back. Each row appears
 * only when there is something behind it — profit not at all for a reader
 * without the cost permission, since the server never sends it.
 */
export function PerformanceInsights({
  insights,
  currency,
  billedAmount,
  staffPay,
}: {
  insights: TInsights | undefined;
  currency: string;
  /** Absent for a reader who may not see staff pay. */
  staffPay?: IBusinessDashboardStats["staffPay"];
  /** Billed in the range — what returns are measured against. */
  billedAmount: number;
}) {
  const { t } = useI18n();
  if (!insights) return null;

  const { profit, salesReturns } = insights;
  const returnRate =
    billedAmount > 0 ? (salesReturns.amount / billedAmount) * 100 : 0;
  const amount = (value: number) => <Money value={value} currency={currency} />;

  return (
    <div className="space-y-3 border-t pt-3">
      {staffPay ? (
        <div className="space-y-1">
          <PanelRow
            label={t("dashboard.business.insights.staffPaid")}
            value={amount(staffPay.paidAmount)}
          />
          <p className="text-xs text-muted-foreground">
            {t("dashboard.business.insights.staffPaidHint", {
              count: staffPay.paymentsCount,
            })}
          </p>
        </div>
      ) : null}

      {profit ? (
        <div className="space-y-1.5">
          <PanelRow
            label={t("dashboard.business.insights.grossProfit")}
            value={amount(profit.grossProfit)}
          />
          <PanelRow
            label={t("dashboard.business.insights.grossMargin")}
            value={`${profit.marginPercent.toFixed(1)}%`}
          />
          <Meter
            value={Math.max(0, Math.min(100, profit.marginPercent))}
            color="var(--viz-good)"
          />
          <p className="text-xs text-muted-foreground">
            {t("dashboard.business.insights.profitHint")}
          </p>
          {[
            [profit.linesBelowCost, "dashboard.business.insights.belowCost"],
            [
              profit.linesBelowMinPrice,
              "dashboard.business.insights.belowMinPrice",
            ],
          ].map(([count, key]) =>
            Number(count) > 0 ? (
              <p
                key={String(key)}
                className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs"
              >
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                {t(key as "dashboard.business.insights.belowCost", {
                  count: Number(count),
                })}
              </p>
            ) : null,
          )}
        </div>
      ) : null}

      {salesReturns.count > 0 ? (
        <div className="space-y-1">
          <PanelRow
            label={t("dashboard.business.insights.salesReturns")}
            value={amount(salesReturns.amount)}
          />
          <p className="text-xs text-muted-foreground">
            {t("dashboard.business.insights.salesReturnsHint", {
              count: salesReturns.count,
              rate: returnRate.toFixed(1),
            })}
          </p>
        </div>
      ) : null}
    </div>
  );
}
