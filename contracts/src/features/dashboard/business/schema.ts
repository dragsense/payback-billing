import { z } from "zod";
import { ESubscriptionBillingCurrency } from "../../subscription/enum";

export const businessDashboardQuerySchema = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
    .optional(),
  /**
   * Every money figure is for this one billing currency — amounts in
   * different currencies are never added together. Omitted, the server picks
   * the currency the business bills in most and reports it back.
   */
  currency: z.nativeEnum(ESubscriptionBillingCurrency).optional(),
});

/** Point-in-time counts — the date range does not apply, bar `newClients`. */
export const businessDashboardOverviewSchema = z.object({
  totalClients: z.number().int().nonnegative(),
  /** Clients whose portal user is active. */
  activeClients: z.number().int().nonnegative(),
  /** Clients created inside the date range. */
  newClients: z.number().int().nonnegative(),
  activeClientSubscriptions: z.number().int().nonnegative(),
  /** Clients holding no active subscription. */
  unsubscribedClients: z.number().int().nonnegative(),
  /** Client subscription plans the business has set up — disabled ones included. */
  totalPlans: z.number().int().nonnegative(),
  /** Plans at least one client is actively subscribed to. */
  plansInUse: z.number().int().nonnegative(),
  disabledPlans: z.number().int().nonnegative(),
  totalStaff: z.number().int().nonnegative(),
  lowStockProducts: z.number().int().nonnegative(),
  pendingBillings: z.number().int().nonnegative(),
  /** Marked overdue, or still pending past the due date — any currency. */
  overdueBillings: z.number().int().nonnegative(),
  /** Paid billings created this month, in the selected currency. */
  paidRevenueThisMonth: z.number().nonnegative(),
});

/** Billing counts inside the date range, for the selected currency. */
export const businessDashboardBillingSummarySchema = z.object({
  totalBillings: z.number().int().nonnegative(),
  paidBillings: z.number().int().nonnegative(),
  pendingBillings: z.number().int().nonnegative(),
  /** Marked overdue, or still pending past the due date. */
  overdueBillings: z.number().int().nonnegative(),
  /** Paid billings as a percentage (0–100) of all billings in range. */
  paymentSuccessRate: z.number().nonnegative(),
});

/** Totals for the selected currency; absent when it has no billings in range. */
export const businessDashboardCurrencyTotalsSchema = z.object({
  currency: z.string(),
  totalAmount: z.number(),
  paidAmount: z.number(),
  pendingAmount: z.number(),
  overdueAmount: z.number(),
  averageAmount: z.number(),
  totalCount: z.number().int().nonnegative(),
  paidCount: z.number().int().nonnegative(),
  pendingCount: z.number().int().nonnegative(),
  overdueCount: z.number().int().nonnegative(),
});

export const businessDashboardRevenuePointSchema = z.object({
  currency: z.string(),
  /** `YYYY-MM-DD` for daily buckets, `YYYY-MM` for monthly ones. */
  period: z.string(),
  total: z.number(),
  paid: z.number(),
});

export const businessDashboardStatusMixSchema = z.object({
  status: z.string(),
  count: z.number().int().nonnegative(),
});

export const businessDashboardRecentBillingSchema = z.object({
  id: z.string(),
  title: z.string(),
  amount: z.number(),
  currency: z.string(),
  status: z.string(),
  dueDate: z.string(),
});

export const businessDashboardRenewalSchema = z.object({
  id: z.string(),
  clientName: z.string(),
  planTitle: z.string(),
  accessUntil: z.string().nullable(),
});

const money = z.number();
/**
 * What the range's product sales earned, from the cost recorded on each
 * invoice line when it was sold. Lines sold before inventory was switched on
 * carry no cost and are left out. Before invoice-level discount and tax.
 */
export const businessDashboardProfitSchema = z.object({
  revenue: money,
  cost: money,
  grossProfit: money,
  /** Gross profit as a percentage (0–100) of revenue. */
  marginPercent: z.number(),
  linesBelowCost: z.number().int().nonnegative(),
  linesBelowMinPrice: z.number().int().nonnegative(),
});

/**
 * What staff were handed inside the date range, in the dashboard's
 * selected currency — the staff paid in it. A member with no currency of their
 * own counts under the business's default one.
 */
export const businessDashboardStaffPaySchema = z.object({
  paidAmount: money,
  paymentsCount: z.number().int().nonnegative(),
});

/** Beyond billing: how sales compare and what product sales earned. */
export const businessDashboardInsightsSchema = z.object({
  /** Credit notes raised inside the range. */
  salesReturns: z.object({
    amount: money,
    count: z.number().int().nonnegative(),
  }),
  /** `null` without `products:view_cost`, or when no line carries a cost. */
  profit: businessDashboardProfitSchema.nullable(),
});

export const businessDashboardStatsSchema = z.object({
  dateRange: z.object({
    from: z.string(),
    to: z.string(),
    isDefault: z.boolean(),
  }),
  /** The currency every amount below is in. */
  currency: z.nativeEnum(ESubscriptionBillingCurrency),
  overview: businessDashboardOverviewSchema,
  billing: businessDashboardBillingSummarySchema,
  currencyTotals: z.array(businessDashboardCurrencyTotalsSchema),
  revenueTimeline: z.object({
    granularity: z.enum(["day", "month"]),
    points: z.array(businessDashboardRevenuePointSchema),
  }),
  statusMix: z.array(businessDashboardStatusMixSchema),
  recentBillings: z.array(businessDashboardRecentBillingSchema),
  upcomingRenewals: z.array(businessDashboardRenewalSchema),
  /** Optional: a response cached from before these figures existed lacks it. */
  insights: businessDashboardInsightsSchema.optional(),
  /** `null` without `staff:view_pay`. Optional for the same reason as above. */
  staffPay: businessDashboardStaffPaySchema.nullable().optional(),
});
