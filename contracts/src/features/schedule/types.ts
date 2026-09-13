import type { z } from "zod";
import type {
  createScheduleSchema,
  scheduleListQuerySchema,
  scheduleTargetSchema,
  updateScheduleSchema,
} from "./schema.js";

export type TCreateScheduleData = z.infer<typeof createScheduleSchema>;
export type TUpdateScheduleData = z.infer<typeof updateScheduleSchema>;
export type TScheduleListQuery = z.infer<typeof scheduleListQuerySchema>;
/** Names a schedule creator stores in `data` so the UI can name the target. */
export type TScheduleTarget = z.infer<typeof scheduleTargetSchema>;
