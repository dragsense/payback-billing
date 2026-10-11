import type { z } from "zod";
import type { businessDashboardStatsSchema } from "./schema";

export interface IBusinessDashboardStats extends z.infer<typeof businessDashboardStatsSchema> {}
