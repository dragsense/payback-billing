import { z } from "zod";
import { ESubscriptionBillingCurrency } from "../../subscription/enum.js";

export const platformOwnerDashboardQuerySchema = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
    .optional(),
  /**
   * Every money figure is for this one billing currency. Omitted, the server
   * picks the currency with the most billings and reports it back.
   */
  currency: z.nativeEnum(ESubscriptionBillingCurrency).optional(),
});

export const platformOwnerDashboardOverviewSchema = z.object({
  activeBusinesses: z.number().int().nonnegative(),
  totalBusinesses: z.number().int().nonnegative(),
  activeSubscriptions: z.number().int().nonnegative(),
  pendingBillings: z.number().int().nonnegative(),
  paidRevenue: z.number().nonnegative(),
  // Billings in the range, in the selected currency.
  totalBillings: z.number().int().nonnegative(),
  paidBillings: z.number().int().nonnegative(),
  billedAmount: z.number().nonnegative(),
  pendingAmount: z.number().nonnegative(),
  /** Marked overdue, or still pending past the due date. */
  overdueBillings: z.number().int().nonnegative(),
  overdueAmount: z.number().nonnegative(),
  averageAmount: z.number().nonnegative(),
  integratedBusinesses: z.number().int().nonnegative(),
  /** Integrations that are switched on. */
  enabledIntegrations: z.number().int().nonnegative(),
  /** Integrations with a token saved — ready to file. */
  configuredIntegrations: z.number().int().nonnegative(),
});

export const platformOwnerDashboardStatsSchema = z.object({
  dateRange: z.object({
    from: z.string(),
    to: z.string(),
    isDefault: z.boolean(),
  }),
  /** The currency every amount below is in. */
  currency: z.nativeEnum(ESubscriptionBillingCurrency),
  overview: platformOwnerDashboardOverviewSchema,
  /** Where the platform stands today — not affected by the date range or currency. */
  glance: z.object({
    totalBusinesses: z.number().int().nonnegative(),
    activeBusinesses: z.number().int().nonnegative(),
    inactiveBusinesses: z.number().int().nonnegative(),
    /** Businesses holding an active subscription. */
    subscribedBusinesses: z.number().int().nonnegative(),
    unsubscribedBusinesses: z.number().int().nonnegative(),
    activeSubscriptions: z.number().int().nonnegative(),
    /** Subscription plans on offer. */
    totalPlans: z.number().int().nonnegative(),
    /** Plans that are not active (inactive or expired) — counted in the total. */
    disabledPlans: z.number().int().nonnegative(),
  }),
  revenueTimeline: z.object({
    granularity: z.enum(["day", "month"]),
    points: z.array(
      z.object({
        /** `YYYY-MM-DD` for daily buckets, `YYYY-MM` for monthly ones. */
        period: z.string(),
        total: z.number(),
        paid: z.number(),
      }),
    ),
  }),
  businessGrowth: z.array(
    z.object({
      period: z.string(),
      businesses: z.number().int().nonnegative(),
    }),
  ),
  subscriptionDistribution: z.array(
    z.object({
      subscriptionTitle: z.string(),
      count: z.number().int().nonnegative(),
      revenue: z.number().nonnegative(),
      color: z.string().optional(),
    }),
  ),
  billingStatusMix: z.array(
    z.object({
      status: z.string(),
      count: z.number().int().nonnegative(),
      amount: z.number().nonnegative(),
    }),
  ),
});
