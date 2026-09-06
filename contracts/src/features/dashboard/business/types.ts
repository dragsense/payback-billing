import type { z } from "zod";
import type { businessDashboardStatsSchema } from "./schema.js";

export type IBusinessDashboardStats = z.infer<
  typeof businessDashboardStatsSchema
>;
