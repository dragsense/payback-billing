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
/** A figure only those with `products:view_cost` are sent. */
const costOnly = z.number().nullable();

const stockAtRiskSchema = z.object({
  /** Batches (places holding one) in this state. */
  count: z.number().int().nonnegative(),
  value: costOnly,
});

/**
 * Stock as it stands now — the date range does not apply. Sent only while
 * the business has inventory switched on.
 */
export const businessDashboardInventorySchema = z.object({
  activeProducts: z.number().int().nonnegative(),
  /** Stock items with nothing on hand. */
  outOfStockProducts: z.number().int().nonnegative(),
  lowStockProducts: z.number().int().nonnegative(),
  /** Everything on hand at its weighted average cost. */
  stockValue: costOnly,
  /** `null` unless batch tracking is on. Each window includes the shorter ones. */
  expiry: z
    .object({
      expired: stockAtRiskSchema,
      within30Days: stockAtRiskSchema,
      within60Days: stockAtRiskSchema,
      within90Days: stockAtRiskSchema,
    })
    .nullable(),
  /** In stock for 90+ days without a single sale in that time. */
  deadStock: stockAtRiskSchema,
  draftOpeningStocks: z.number().int().nonnegative(),
  /** Active suppliers whose ATL status was never checked, or not in 30 days. */
  staleAtlSuppliers: z.number().int().nonnegative(),
  /**
   * Purchasing and stock documents that are waiting on someone. Optional:
   * older cached responses lack it.
   */
  workflow: z
    .object({
      /** Draft purchase orders — not yet an order the supplier can act on. */
      purchaseOrdersToApprove: z.number().int().nonnegative(),
      /** Approved orders with goods still to arrive. */
      purchaseOrdersOpen: z.number().int().nonnegative(),
      /** Posted goods receipts with lines no invoice has covered yet. */
      receiptsNotInvoiced: z.number().int().nonnegative(),
      /** Transfers that left one warehouse and have not reached the other. */
      transfersInTransit: z.number().int().nonnegative(),
      /** Stock adjustments above the approval limit, waiting for sign-off. */
      adjustmentsToApprove: z.number().int().nonnegative(),
      /** Stock counts started and not yet posted. */
      openStockCounts: z.number().int().nonnegative(),
    })
    .optional(),
  /** Movement inside the date range. `null` without `products:view_cost`. */
  movement: z
    .object({
      stockInValue: money,
      stockOutValue: money,
      /** Manual adjustments that took stock out — damage, expiry, loss. */
      writeOffValue: money,
      /** How long today's stock lasts at the range's rate of sale. */
      daysOfStock: z.number().nullable(),
    })
    .nullable(),
});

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

export const businessDashboardTopProductSchema = z.object({
  productId: z.string(),
  name: z.string(),
  category: z.string().nullable(),
  quantity: z.number(),
  revenue: money,
  profit: costOnly,
});

export const businessDashboardTopCustomerSchema = z.object({
  companyId: z.string().nullable(),
  name: z.string(),
  amount: money,
  count: z.number().int().nonnegative(),
});

export const businessDashboardCategorySalesSchema = z.object({
  /** `null` gathers the products with no category. */
  category: z.string().nullable(),
  revenue: money,
});

/**
 * What is owed to suppliers right now, and what was bought in the range.
 * Sent only while the business has inventory switched on.
 */
export const businessDashboardPayablesSchema = z.object({
  /** Every unpaid posted purchase invoice. */
  outstanding: money,
  /** Of that, what is past its due date. */
  overdue: money,
  /** Falling due in the next seven days. */
  dueThisWeek: money,
  /** Paid to suppliers and not yet set against an invoice. */
  advances: money,
  /** Posted purchase invoices inside the date range. */
  purchasesAmount: money,
  purchasesCount: z.number().int().nonnegative(),
  /** Sales tax on this calendar month's purchase invoices. */
  inputTaxThisMonth: money,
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

/** Beyond billing: how sales compare, who and what sold, and the stock behind it. */
export const businessDashboardInsightsSchema = z.object({
  /** Credit notes raised inside the range. */
  salesReturns: z.object({
    amount: money,
    count: z.number().int().nonnegative(),
  }),
  topCustomers: z.array(businessDashboardTopCustomerSchema),
  topProducts: z.array(businessDashboardTopProductSchema),
  salesByCategory: z.array(businessDashboardCategorySalesSchema),
  /** `null` while inventory is off. */
  inventory: businessDashboardInventorySchema.nullable(),
  /** `null` while inventory is off. Optional: older cached responses lack it. */
  payables: businessDashboardPayablesSchema.nullable().optional(),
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
