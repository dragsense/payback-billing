import type { z } from "zod";
import type { businessDashboardStatsSchema } from "./schema.js";

export interface IBusinessDashboardStats extends z.infer<typeof businessDashboardStatsSchema> {}
