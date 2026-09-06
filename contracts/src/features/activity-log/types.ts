import type { z } from "zod";
import type {
  activityLogListQuerySchema,
  activityLogSchema,
  createActivityLogSchema,
} from "./schema.js";

export type TCreateActivityLogData = z.infer<typeof createActivityLogSchema>;
export type IActivityLog = z.infer<typeof activityLogSchema>;
export type TActivityLogListQuery = z.infer<typeof activityLogListQuerySchema>;
