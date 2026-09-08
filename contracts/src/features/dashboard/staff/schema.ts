import { z } from "zod";

export const staffDashboardRenewalSchema = z.object({
  id: z.string(),
  clientName: z.string(),
  planTitle: z.string(),
  accessUntil: z.string().nullable(),
});

export const staffDashboardStatsSchema = z.object({
  totalClients: z.number().int().nonnegative(),
  activeClientSubscriptions: z.number().int().nonnegative(),
  pendingBillings: z.number().int().nonnegative(),
  lowStockProducts: z.number().int().nonnegative(),
  /** Sum of `paidAmount` on billings this staff member recorded via `pay()`. */
  collectedAmount: z.number().nonnegative(),
  upcomingRenewals: z.array(staffDashboardRenewalSchema),
});
