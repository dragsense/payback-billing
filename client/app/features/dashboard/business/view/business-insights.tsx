import type { ComponentProps, ReactNode } from "react";
import { Link } from "react-router";
import {
  ESubscriptionBillingCurrency,
  type EUserLevels,
  type IBusinessDashboardStats,
} from "@payback-billing/contracts";
import {
  AlertTriangle,
  Archive,
  ArrowLeftRight,
  BadgeCheck,
  Boxes,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  FilePen,
  PackageOpen,
  Truck,
  Hourglass,
  Landmark,
  Package,
  PackageMinus,
  ShieldQuestion,
  ShoppingCart,
  Wallet,
} from "lucide-react";
import { CardPanel, Money, StatCard } from "~/components/layout-ui";
import { APP_ROUTES, buildLevelRoute } from "~/config";
import { useSession } from "~/features/auth";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { Meter } from "../../shared/viz";

type TInsights = NonNullable<IBusinessDashboardStats["insights"]>;
type TInventory = NonNullable<TInsights["inventory"]>;

/** Stock is valued at cost, and cost is kept in rupees whatever is billed in. */
const COST_CURRENCY = ESubscriptionBillingCurrency.PKR;

/** A path under the signed-in user's own role prefix. */
function useLevelLink() {
  const session = useSession();
  return (route: string) =>
    session
      ? buildLevelRoute(session.user.level as EUserLevels, route)
      : route;
}

/** A stat card that opens the list behind its number. */
function LinkedStatCard({
  to,
  ...card
}: ComponentProps<typeof StatCard> & { to: string }) {
  return (
    <Link
      to={to}
      className="block rounded-xl transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <StatCard {...card} className={cn("h-full", card.className)} />
    </Link>
  );
}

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

/**
 * Stock as it stands now, and what is waiting on someone. Shown only while
 * the business keeps stock — the server sends no `inventory` otherwise, so a
 * billing-only business sees the dashboard it always had. A card whose figure
 * the reader may not see (a cost) is left out, never shown as zero.
 */
export function StockGlance({ inventory }: { inventory: TInventory | null | undefined }) {
  const { t } = useI18n();
  const link = useLevelLink();
  if (!inventory) return null;

  const cost = (value: number) => (
    <Money value={value} currency={COST_CURRENCY} threshold={1000} />
  );
  const { expiry, deadStock } = inventory;
  // Documents waiting on someone, each with the list that clears it.
  const workflow = inventory.workflow;
  const waiting = workflow
    ? ([
        {
          key: "purchaseOrdersToApprove",
          count: workflow.purchaseOrdersToApprove,
          to: APP_ROUTES.PURCHASE_ORDERS,
          icon: ClipboardList,
          tone: "amber",
        },
        {
          key: "purchaseOrdersOpen",
          count: workflow.purchaseOrdersOpen,
          to: APP_ROUTES.PURCHASE_ORDERS,
          icon: Truck,
          tone: "blue",
        },
        {
          key: "receiptsNotInvoiced",
          count: workflow.receiptsNotInvoiced,
          to: APP_ROUTES.GOODS_RECEIPTS,
          icon: PackageOpen,
          tone: "violet",
        },
        {
          key: "transfersInTransit",
          count: workflow.transfersInTransit,
          to: APP_ROUTES.STOCK_TRANSFERS,
          icon: ArrowLeftRight,
          tone: "teal",
        },
        {
          key: "adjustmentsToApprove",
          count: workflow.adjustmentsToApprove,
          to: APP_ROUTES.STOCK_ADJUSTMENTS,
          icon: BadgeCheck,
          tone: "red",
        },
        {
          key: "openStockCounts",
          count: workflow.openStockCounts,
          to: APP_ROUTES.STOCK_COUNTS,
          icon: ClipboardCheck,
          tone: "amber",
        },
      ] as const).filter((item) => item.count > 0)
    : [];
  const needsAttention =
    inventory.draftOpeningStocks > 0 ||
    inventory.staleAtlSuppliers > 0 ||
    waiting.length > 0;

  return (
    <>
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold">
            {t("dashboard.business.insights.stock")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("dashboard.business.insights.stockHint")}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {inventory.stockValue !== null ? (
            <LinkedStatCard
              to={link(APP_ROUTES.STOCK_IN_HAND)}
              icon={Boxes}
              tone="green"
              label={t("dashboard.business.insights.stockValue")}
              value={cost(inventory.stockValue)}
              hint={t("dashboard.business.insights.stockValueHint")}
            />
          ) : null}
          <LinkedStatCard
            to={link(APP_ROUTES.PRODUCTS)}
            icon={Package}
            tone="blue"
            label={t("dashboard.business.insights.activeProducts")}
            value={inventory.activeProducts}
            hint={t("dashboard.business.insights.activeProductsHint", {
              count: inventory.outOfStockProducts,
            })}
          />
          <LinkedStatCard
            to={link(APP_ROUTES.PRODUCTS)}
            icon={PackageMinus}
            tone="amber"
            label={t("dashboard.business.insights.lowStock")}
            value={inventory.lowStockProducts}
            hint={t("dashboard.business.insights.lowStockHint")}
          />
          <LinkedStatCard
            to={link(APP_ROUTES.STOCK_IN_HAND)}
            icon={Archive}
            tone="violet"
            label={t("dashboard.business.insights.deadStock")}
            value={
              deadStock.value !== null ? cost(deadStock.value) : deadStock.count
            }
            hint={t("dashboard.business.insights.deadStockHint", {
              count: deadStock.count,
            })}
          />
          {/* Expiry only means something where batches are tracked. */}
          {expiry ? (
            <>
              <LinkedStatCard
                to={link(APP_ROUTES.STOCK_IN_HAND)}
                icon={Hourglass}
                tone="amber"
                label={t("dashboard.business.insights.nearExpiry")}
                value={
                  expiry.within30Days.value !== null
                    ? cost(expiry.within30Days.value)
                    : t("dashboard.business.insights.batches", {
                        count: expiry.within30Days.count,
                      })
                }
                hint={t("dashboard.business.insights.nearExpiryHint", {
                  in60: expiry.within60Days.count,
                  in90: expiry.within90Days.count,
                })}
              />
              <LinkedStatCard
                to={link(APP_ROUTES.STOCK_IN_HAND)}
                icon={CalendarClock}
                tone="red"
                label={t("dashboard.business.insights.expired")}
                value={
                  expiry.expired.value !== null
                    ? cost(expiry.expired.value)
                    : t("dashboard.business.insights.batches", {
                        count: expiry.expired.count,
                      })
                }
                hint={t("dashboard.business.insights.expiredHint")}
              />
            </>
          ) : null}
        </div>
      </section>

      {needsAttention ? (
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold">
              {t("dashboard.business.insights.attention")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("dashboard.business.insights.attentionHint")}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {inventory.draftOpeningStocks > 0 ? (
              <LinkedStatCard
                to={link(APP_ROUTES.OPENING_STOCKS)}
                icon={FilePen}
                tone="amber"
                label={t("dashboard.business.insights.draftOpeningStocks")}
                value={inventory.draftOpeningStocks}
                hint={t("dashboard.business.insights.draftOpeningStocksHint")}
              />
            ) : null}
            {inventory.staleAtlSuppliers > 0 ? (
              <LinkedStatCard
                to={link(APP_ROUTES.SUPPLIERS)}
                icon={ShieldQuestion}
                tone="teal"
                label={t("dashboard.business.insights.staleAtl")}
                value={inventory.staleAtlSuppliers}
                hint={t("dashboard.business.insights.staleAtlHint")}
              />
            ) : null}
            {waiting.map((item) => (
              <LinkedStatCard
                key={item.key}
                to={link(item.to)}
                icon={item.icon}
                tone={item.tone}
                label={t(`dashboard.business.insights.workflow.${item.key}`)}
                value={item.count}
                hint={t(`dashboard.business.insights.workflow.${item.key}Hint`)}
              />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

/**
 * What is owed to suppliers, and what was bought in the range. Like stock, it
 * is only sent while the business has inventory on — and to a staff member,
 * only with the payables permission.
 */
export function PayablesGlance({
  payables,
}: {
  payables: TInsights["payables"];
}) {
  const { t } = useI18n();
  const link = useLevelLink();
  if (!payables) return null;

  const cost = (value: number) => (
    <Money value={value} currency={COST_CURRENCY} threshold={1000} />
  );

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold">
          {t("dashboard.business.insights.payables")}
        </h2>
        <p className="text-xs text-muted-foreground">
          {t("dashboard.business.insights.payablesHint")}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <LinkedStatCard
          to={link(APP_ROUTES.PAYABLES)}
          icon={Wallet}
          tone="blue"
          label={t("dashboard.business.insights.payablesTotal")}
          value={cost(payables.outstanding)}
          hint={t("dashboard.business.insights.payablesAdvances", {
            amount: payables.advances.toLocaleString(),
          })}
        />
        <LinkedStatCard
          to={link(APP_ROUTES.PAYABLES)}
          icon={AlertTriangle}
          tone="red"
          label={t("dashboard.business.insights.payablesOverdue")}
          value={cost(payables.overdue)}
          hint={t("dashboard.business.insights.payablesDueThisWeek", {
            amount: payables.dueThisWeek.toLocaleString(),
          })}
        />
        <LinkedStatCard
          to={link(APP_ROUTES.PURCHASES)}
          icon={ShoppingCart}
          tone="violet"
          label={t("dashboard.business.insights.purchases")}
          value={cost(payables.purchasesAmount)}
          hint={t("dashboard.business.insights.purchasesHint", {
            count: payables.purchasesCount,
          })}
        />
        <LinkedStatCard
          to={link(APP_ROUTES.INPUT_TAX_REGISTER)}
          icon={Landmark}
          tone="teal"
          label={t("dashboard.business.insights.inputTax")}
          value={cost(payables.inputTaxThisMonth)}
          hint={t("dashboard.business.insights.inputTaxHint")}
        />
      </div>
    </section>
  );
}

/** One ranked row: a name, a line under it, and its figure with a bar. */
function RankedRow({
  title,
  detail,
  value,
  share,
}: {
  title: ReactNode;
  detail?: ReactNode;
  value: ReactNode;
  /** 0–100, against the largest row. */
  share: number;
}) {
  return (
    <li className="space-y-1.5 py-2.5 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{title}</p>
          {detail ? (
            <p className="truncate text-xs text-muted-foreground">{detail}</p>
          ) : null}
        </div>
        <span className="shrink-0 text-sm font-medium tabular-nums">
          {value}
        </span>
      </div>
      <Meter value={share} color="var(--viz-billed)" />
    </li>
  );
}

/**
 * Who and what sold in the range, and how stock moved. `showSales` is the
 * staff verdict for billing data; the stock movement panel carries costs, so
 * it only arrives for a reader who may see them.
 */
export function InsightPanels({
  insights,
  currency,
  showSales,
}: {
  insights: TInsights | undefined;
  currency: string;
  showSales: boolean;
}) {
  const { t } = useI18n();
  if (!insights) return null;

  const { topProducts, topCustomers, salesByCategory, inventory } = insights;
  const movement = inventory?.movement ?? null;
  const amount = (value: number) => <Money value={value} currency={currency} />;
  const cost = (value: number) => <Money value={value} currency={COST_CURRENCY} />;
  const share = (value: number, rows: number[]) => {
    const top = Math.max(...rows, 0);
    return top > 0 ? (value / top) * 100 : 0;
  };

  // Nothing to say at all: no product has ever been put on an invoice line.
  const hasSales = showSales && (topProducts.length > 0 || topCustomers.length > 0);
  if (!hasSales && !movement) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {showSales ? (
        <>
          <CardPanel title={t("dashboard.business.insights.topProducts")}>
            {topProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("dashboard.business.insights.noSales")}
              </p>
            ) : (
              <ul className="divide-y">
                {topProducts.map((row) => (
                  <RankedRow
                    key={row.productId}
                    title={row.name}
                    detail={
                      <>
                        {t("dashboard.business.insights.sold", {
                          quantity: row.quantity,
                        })}
                        {row.profit !== null
                          ? ` · ${t("dashboard.business.insights.profit", {
                              amount: `${currency} ${row.profit.toLocaleString()}`,
                            })}`
                          : ""}
                      </>
                    }
                    value={amount(row.revenue)}
                    share={share(
                      row.revenue,
                      topProducts.map((p) => p.revenue),
                    )}
                  />
                ))}
              </ul>
            )}
            {salesByCategory.length > 0 ? (
              <div className="mt-4 space-y-2 border-t pt-3">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("dashboard.business.insights.byCategory")}
                </p>
                {salesByCategory.map((row) => (
                  <PanelRow
                    key={row.category ?? "none"}
                    label={
                      row.category ??
                      t("dashboard.business.insights.uncategorised")
                    }
                    value={amount(row.revenue)}
                  />
                ))}
              </div>
            ) : null}
          </CardPanel>

          <CardPanel title={t("dashboard.business.insights.topCustomers")}>
            {topCustomers.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("dashboard.business.insights.noCustomers")}
              </p>
            ) : (
              <ul className="divide-y">
                {topCustomers.map((row) => (
                  <RankedRow
                    key={row.companyId ?? row.name}
                    title={row.name}
                    detail={t("dashboard.business.insights.invoices", {
                      count: row.count,
                    })}
                    value={amount(row.amount)}
                    share={share(
                      row.amount,
                      topCustomers.map((c) => c.amount),
                    )}
                  />
                ))}
              </ul>
            )}
          </CardPanel>
        </>
      ) : null}

      {movement ? (
        <CardPanel
          title={t("dashboard.business.insights.movement")}
          description={t("dashboard.business.insights.movementHint")}
        >
          <div className="space-y-3">
            <PanelRow
              label={t("dashboard.business.insights.stockIn")}
              value={cost(movement.stockInValue)}
            />
            <PanelRow
              label={t("dashboard.business.insights.stockOut")}
              value={cost(movement.stockOutValue)}
            />
            {/* A rising figure here is the early sign of loss or theft. */}
            <PanelRow
              label={t("dashboard.business.insights.writeOffs")}
              value={
                <span
                  className={
                    movement.writeOffValue > 0 ? "text-destructive" : undefined
                  }
                >
                  {cost(movement.writeOffValue)}
                </span>
              }
            />
            <div className="space-y-1 border-t pt-3">
              <PanelRow
                label={t("dashboard.business.insights.daysOfStock")}
                value={movement.daysOfStock ?? t("common.status.dash")}
              />
              <p className="text-xs text-muted-foreground">
                {movement.daysOfStock !== null
                  ? t("dashboard.business.insights.daysOfStockValue", {
                      days: movement.daysOfStock,
                    })
                  : t("dashboard.business.insights.daysOfStockNone")}
              </p>
            </div>
          </div>
        </CardPanel>
      ) : null}
    </div>
  );
}
