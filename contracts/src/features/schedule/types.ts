import type { z } from "zod";
import type {
  createScheduleSchema,
  scheduleListQuerySchema,
  updateScheduleSchema,
} from "./schema.js";

export type TCreateScheduleData = z.infer<typeof createScheduleSchema>;
export type TUpdateScheduleData = z.infer<typeof updateScheduleSchema>;
export type TScheduleListQuery = z.infer<typeof scheduleListQuerySchema>;
