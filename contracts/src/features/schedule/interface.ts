import { timestampSchema } from "../../common/schema.js";
import { z } from "zod";
import {
  EIntervalUnit,
  EScheduleFrequency,
  EScheduleStatus,
} from "./enum.js";

export const scheduleSchema = z.object({
  id: z.string().uuid(),
  title: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  entityId: z.string().optional().nullable(),
  action: z.string(),
  frequency: z.nativeEnum(EScheduleFrequency),
  status: z.nativeEnum(EScheduleStatus),
  startDate: z.string().or(z.coerce.date()),
  endDate: z.string().or(z.coerce.date()).nullable().optional(),
  nextRunDate: z.string().or(z.coerce.date()),
  lastRunAt: z.string().or(z.coerce.date()).nullable().optional(),
  timezone: z.string().nullable().optional(),
  intervalUnit: z.nativeEnum(EIntervalUnit).nullable().optional(),
  executionCount: z.number().int().optional(),
  successCount: z.number().int().optional(),
  failureCount: z.number().int().optional(),
  createdAt: timestampSchema.or(z.string()).optional(),
  updatedAt: timestampSchema.or(z.string()).optional(),
});
