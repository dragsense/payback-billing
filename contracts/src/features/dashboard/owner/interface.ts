import type { z } from "zod";
import type {
  ownerDashboardBusinessSchema,
  ownerDashboardStatsSchema,
} from "./schema.js";

export interface IOwnerDashboardBusiness extends z.infer<typeof ownerDashboardBusinessSchema> {}
export interface IOwnerDashboardStats extends z.infer<typeof ownerDashboardStatsSchema> {}
