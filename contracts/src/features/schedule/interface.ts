import type { z } from "zod";
import type {
  scheduleExecutionSchema,
  scheduleSchema,
} from "./schema.js";

export interface ISchedule extends z.infer<typeof scheduleSchema> {}

export interface IScheduleExecution
  extends z.infer<typeof scheduleExecutionSchema> {}
