import type { z } from "zod";
import type { platformOwnerDashboardStatsSchema } from "./schema";

export interface IPlatformOwnerDashboardStats
  extends z.infer<typeof platformOwnerDashboardStatsSchema> {}
