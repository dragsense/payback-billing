import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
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

export const activityLogListQuerySchema = querySchema.extend({
  type: z.nativeEnum(EActivityType).optional(),
  status: z.nativeEnum(EActivityStatus).optional(),
});
