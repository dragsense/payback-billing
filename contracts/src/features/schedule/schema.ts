import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import {
  EIntervalUnit,
  EScheduleExecutionStatus,
  EScheduleFrequency,
  EScheduleStatus,
  EScheduleTargetType,
} from "./enum.js";

/** Schedule list filters — state, cadence, action, and the next-run window. */
export const scheduleListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Title, description or action",
    order: 1,
  }),
  status: field(z.nativeEnum(EScheduleStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  frequency: field(z.nativeEnum(EScheduleFrequency).optional(), {
    type: "select",
    label: "Frequency",
    filter: "eq",
    order: 3,
  }),
  nextRunDate: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Next run",
    filter: "between",
    order: 4,
  }),
  lastRunAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Last run",
    filter: "between",
    order: 5,
  }),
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

/** One recorded run — kept on the schedule itself (`executionHistory`). */
export const scheduleExecutionSchema = z.object({
  executedAt: z.string().or(z.coerce.date()),
  status: z.nativeEnum(EScheduleExecutionStatus),
  errorMessage: z.string().nullable().optional(),
});

/**
 * Who the schedule runs for, by name. The creator writes these into `data`
 * alongside the ids it already stores, so the UI can say "Acme — Pro plan"
 * instead of showing a raw id (no extra columns, no extra fetch).
 */
export const scheduleTargetSchema = z.object({
  targetType: z.nativeEnum(EScheduleTargetType).optional(),
  /** Business or client this run bills. */
  targetName: z.string().optional(),
  /** Plan / subscription being billed. */
  subscriptionName: z.string().optional(),
});

export const scheduleSchema = z.object({
  id: z.string().uuid(),
  title: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  entityId: z.string().optional().nullable(),
  action: z.string(),
  /** Payload the action runs with — ids plus the names above. */
  data: z
    .record(z.string(), z.unknown())
    .and(scheduleTargetSchema.partial())
    .nullable()
    .optional(),
  frequency: z.nativeEnum(EScheduleFrequency),
  status: z.nativeEnum(EScheduleStatus),
  startDate: z.string().or(z.coerce.date()),
  endDate: z.string().or(z.coerce.date()).nullable().optional(),
  nextRunDate: z.string().or(z.coerce.date()),
  lastRunAt: z.string().or(z.coerce.date()).nullable().optional(),
  timezone: z.string().nullable().optional(),
  timeOfDay: z.string().nullable().optional(),
  cronExpression: z.string().nullable().optional(),
  intervalUnit: z.nativeEnum(EIntervalUnit).nullable().optional(),
  intervalValue: z.number().int().nullable().optional(),
  weekDays: z.array(z.number().int()).nullable().optional(),
  monthDays: z.array(z.number().int()).nullable().optional(),
  months: z.array(z.number().int()).nullable().optional(),
  executionCount: z.number().int().optional(),
  successCount: z.number().int().optional(),
  failureCount: z.number().int().optional(),
  lastExecutionStatus: z.string().nullable().optional(),
  lastErrorMessage: z.string().nullable().optional(),
  executionHistory: z.array(scheduleExecutionSchema).nullable().optional(),
  retryOnFailure: z.boolean().optional(),
  maxRetries: z.number().int().optional(),
  currentRetries: z.number().int().optional(),
  retryDelayMinutes: z.number().int().optional(),
  createdAt: timestampSchema.or(z.string()).optional(),
  updatedAt: timestampSchema.or(z.string()).optional(),
});
