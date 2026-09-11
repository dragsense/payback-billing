import type { z } from "zod";
import type { platformOwnerDashboardStatsSchema } from "./schema.js";

export interface IPlatformOwnerDashboardStats
  extends z.infer<typeof platformOwnerDashboardStatsSchema> {}
