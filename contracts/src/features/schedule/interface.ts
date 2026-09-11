import type { z } from "zod";
import type { scheduleSchema } from "./schema.js";

export interface ISchedule extends z.infer<typeof scheduleSchema> {}
