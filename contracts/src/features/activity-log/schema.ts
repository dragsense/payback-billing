import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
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
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
  errorMessage: z.string().nullable().optional(),
  createdAt: z.string().datetime().or(z.string()),
  updatedAt: z.string().datetime().or(z.string()).optional(),
});

export const activityLogListQuerySchema = listQuerySchema.extend({
  type: z.nativeEnum(EActivityType).optional(),
  status: z.nativeEnum(EActivityStatus).optional(),
});
