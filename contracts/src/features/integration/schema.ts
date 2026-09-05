import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
import {
  EIntegrationSubmissionStatus,
  EIntegrationType,
} from "./enum.js";

export const businessIntegrationSchema = z.object({
  id: z.string().uuid(),
  businessId: z.string().uuid(),
  type: z.nativeEnum(EIntegrationType),
  isEnabled: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createBusinessIntegrationSchema = z.object({
  businessId: z.string().uuid(),
  type: z.nativeEnum(EIntegrationType),
  token: z.string().min(1).max(512).optional(),
  isEnabled: z.boolean().optional().default(true),
});

export const updateBusinessIntegrationSchema = z.object({
  token: z.string().min(1).max(512).nullable().optional(),
  isEnabled: z.boolean().optional(),
});

export const businessIntegrationListQuerySchema = listQuerySchema.extend({
  businessId: z.string().uuid().optional(),
  type: z.nativeEnum(EIntegrationType).optional(),
});

export const billingIntegrationStatusSchema = z.object({
  id: z.string().uuid(),
  billingId: z.string().uuid(),
  type: z.nativeEnum(EIntegrationType),
  status: z.nativeEnum(EIntegrationSubmissionStatus),
  submittedAt: z.string().datetime().nullable(),
  invoices: z.array(z.string()).nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const billingIntegrationStatusListQuerySchema = listQuerySchema.extend({
  billingId: z.string().uuid().optional(),
  type: z.nativeEnum(EIntegrationType).optional(),
  status: z.nativeEnum(EIntegrationSubmissionStatus).optional(),
});
