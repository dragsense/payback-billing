import { z } from "zod";

export const ownerDashboardBusinessSchema = z.object({
  id: z.string(),
  name: z.string(),
  subdomain: z.string().nullable(),
  tenantId: z.string(),
  createdAt: z.string(),
});

export const ownerDashboardStatsSchema = z.object({
  business: ownerDashboardBusinessSchema.nullable(),
});
