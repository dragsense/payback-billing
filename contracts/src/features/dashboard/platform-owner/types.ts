import type { z } from "zod";
import type { platformOwnerDashboardQuerySchema } from "./schema";

export type TPlatformOwnerDashboardQuery = z.infer<
  typeof platformOwnerDashboardQuerySchema
>;
