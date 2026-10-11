import type { z } from "zod";
import type { staffDashboardStatsSchema } from "./schema";

export interface IStaffDashboardStats extends z.infer<typeof staffDashboardStatsSchema> {}
