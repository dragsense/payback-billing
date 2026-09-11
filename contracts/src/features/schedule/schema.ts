import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import {
  EIntervalUnit,
  EScheduleFrequency,
  EScheduleStatus,
} from "./enum.js";

export const scheduleListQuerySchema = querySchema.extend({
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
