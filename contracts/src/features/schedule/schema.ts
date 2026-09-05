import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
import {
  EIntervalUnit,
  EScheduleFrequency,
  EScheduleStatus,
} from "./enum.js";

export const scheduleListQuerySchema = listQuerySchema.extend({
  status: z.nativeEnum(EScheduleStatus).optional(),
  frequency: z.nativeEnum(EScheduleFrequency).optional(),
});

export const createScheduleSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  entityId: z.string().optional(),
  action: z.string().min(1),
  data: z.record(z.string(), z.unknown()).optional(),
  frequency: z.nativeEnum(EScheduleFrequency).default(EScheduleFrequency.ONCE),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().nullable().optional(),
  timeOfDay: z.string().optional(),
  endTime: z.string().optional(),
  intervalValue: z.number().int().optional(),
  intervalUnit: z.nativeEnum(EIntervalUnit).optional(),
  interval: z.number().int().optional(),
  timezone: z.string().default("UTC"),
  cronExpression: z.string().optional(),
  weekDays: z.array(z.number().int()).optional(),
  monthDays: z.array(z.number().int()).optional(),
  months: z.array(z.number().int()).optional(),
  status: z.nativeEnum(EScheduleStatus).optional(),
  nextRunDate: z.coerce.date().optional(),
  retryOnFailure: z.boolean().optional(),
  maxRetries: z.number().int().optional(),
  retryDelayMinutes: z.number().int().optional(),
});

export const updateScheduleSchema = createScheduleSchema.partial();
