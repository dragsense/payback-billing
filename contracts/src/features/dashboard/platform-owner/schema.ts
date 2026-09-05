import { z } from "zod";

export const platformOwnerDashboardQuerySchema = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
    .optional(),
});

export const platformOwnerDashboardOverviewSchema = z.object({
  activeBusinesses: z.number().int().nonnegative(),
  totalBusinesses: z.number().int().nonnegative(),
  activeSubscriptions: z.number().int().nonnegative(),
  pendingBillings: z.number().int().nonnegative(),
  paidRevenue: z.number().nonnegative(),
  integratedBusinesses: z.number().int().nonnegative(),
});

export const platformOwnerDashboardStatsSchema = z.object({
  dateRange: z.object({
    from: z.string(),
    to: z.string(),
    isDefault: z.boolean(),
  }),
  overview: platformOwnerDashboardOverviewSchema,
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
