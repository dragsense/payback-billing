import type { z } from "zod";
import type {
  activityLogListQuerySchema,
  createActivityLogSchema,
} from "./schema.js";

export type TCreateActivityLogData = z.infer<typeof createActivityLogSchema>;
export type TActivityLogListQuery = z.infer<typeof activityLogListQuerySchema>;
