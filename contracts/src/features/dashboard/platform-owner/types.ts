import type { z } from "zod";
import type { platformOwnerDashboardQuerySchema } from "./schema.js";

export type TPlatformOwnerDashboardQuery = z.infer<
  typeof platformOwnerDashboardQuerySchema
>;
