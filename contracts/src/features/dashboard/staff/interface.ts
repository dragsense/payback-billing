import type { z } from "zod";
import type { staffDashboardStatsSchema } from "./schema.js";

export interface IStaffDashboardStats extends z.infer<typeof staffDashboardStatsSchema> {}
