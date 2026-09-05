import type { z } from "zod";
import type {
  platformOwnerDashboardQuerySchema,
  platformOwnerDashboardStatsSchema,
} from "./schema.js";

export type TPlatformOwnerDashboardQuery = z.infer<
  typeof platformOwnerDashboardQuerySchema
>;
export type IPlatformOwnerDashboardStats = z.infer<
  typeof platformOwnerDashboardStatsSchema
>;
