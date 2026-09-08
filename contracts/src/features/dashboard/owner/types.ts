import type { z } from "zod";
import type {
  ownerDashboardBusinessSchema,
  ownerDashboardStatsSchema,
} from "./schema.js";

export type IOwnerDashboardBusiness = z.infer<
  typeof ownerDashboardBusinessSchema
>;
export type IOwnerDashboardStats = z.infer<typeof ownerDashboardStatsSchema>;
