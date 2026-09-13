import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { userSchema } from "../user/schema.js";
import { EActivityStatus, EActivityType } from "./enum.js";

export const createActivityLogSchema = z.object({
  description: z.string().min(1),
  type: z.nativeEnum(EActivityType),
  status: z.nativeEnum(EActivityStatus),
  ipAddress: z.string().optional(),
  userAgent: z.string().optional(),
  endpoint: z.string().optional(),
  method: z.string().optional(),
  statusCode: z.number().int().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  errorMessage: z.string().optional(),
  module: z.string().optional(),
});

/**
 * What the activity-log interceptor records in `metadata`. Request body
 * *keys* only — values are never stored (passwords, tokens, …).
 */
export const activityLogMetadataSchema = z
  .object({
    durationMs: z.number().optional(),
    bodyKeys: z.array(z.string()).optional(),
    userId: z.string().optional(),
    businessId: z.string().optional(),
    module: z.string().optional(),
  })
  .passthrough();

export const activityLogSchema = z.object({
  id: z.string().uuid(),
  description: z.string(),
  type: z.nativeEnum(EActivityType),
  status: z.nativeEnum(EActivityStatus),
  ipAddress: z.string().nullable().optional(),
  userAgent: z.string().nullable().optional(),
  endpoint: z.string().nullable().optional(),
  method: z.string().nullable().optional(),
  statusCode: z.number().int().nullable().optional(),
  metadata: activityLogMetadataSchema.nullable().optional(),
  errorMessage: z.string().nullable().optional(),
  tenantId: z.string().uuid().nullable().optional(),
  createdByUserId: z.string().uuid().nullable().optional(),
  /** Actor, joined from `createdByUserId`. */
  createdBy: userSchema.nullable().optional(),
  createdAt: timestampSchema.or(z.string()),
  updatedAt: timestampSchema.or(z.string()).optional(),
});

/** Activity log filters — kind, outcome, HTTP method and time window. */
export const activityLogListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Description, endpoint, user or error",
    order: 1,
  }),
  type: field(z.nativeEnum(EActivityType).optional(), {
    type: "select",
    label: "Type",
    filter: "eq",
    order: 2,
  }),
  status: field(z.nativeEnum(EActivityStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 3,
  }),
  method: field(z.string().optional(), {
    type: "select",
    label: "Method",
    filter: "eqi",
    options: ["GET", "POST", "PATCH", "PUT", "DELETE"].map((value) => ({
      label: value,
      value,
    })),
    order: 4,
  }),
  createdAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "When",
    filter: "between",
    order: 5,
  }),
});
