import type { z } from "zod";
import type { businessDashboardQuerySchema } from "./schema";

export type TBusinessDashboardQuery = z.infer<
  typeof businessDashboardQuerySchema
>;
