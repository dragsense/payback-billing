import { z } from "zod";

export const businessDashboardOverviewSchema = z.object({
  totalClients: z.number().int().nonnegative(),
  activeClientSubscriptions: z.number().int().nonnegative(),
  totalStaff: z.number().int().nonnegative(),
  lowStockProducts: z.number().int().nonnegative(),
  pendingBillings: z.number().int().nonnegative(),
  paidRevenueThisMonth: z.number().nonnegative(),
});

export const businessDashboardRecentBillingSchema = z.object({
  id: z.string(),
  title: z.string(),
  amount: z.number(),
  status: z.string(),
  dueDate: z.string(),
});

export const businessDashboardRenewalSchema = z.object({
  id: z.string(),
  clientName: z.string(),
  planTitle: z.string(),
  accessUntil: z.string().nullable(),
});

export const businessDashboardStatsSchema = z.object({
  overview: businessDashboardOverviewSchema,
  recentBillings: z.array(businessDashboardRecentBillingSchema),
  upcomingRenewals: z.array(businessDashboardRenewalSchema),
});
