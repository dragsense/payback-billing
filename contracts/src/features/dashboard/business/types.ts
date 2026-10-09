import type { z } from "zod";
import type { businessDashboardQuerySchema } from "./schema.js";

export type TBusinessDashboardQuery = z.infer<
  typeof businessDashboardQuerySchema
>;
