import type { z } from "zod";
import type { staffDashboardStatsSchema } from "./schema.js";

export type IStaffDashboardStats = z.infer<typeof staffDashboardStatsSchema>;
