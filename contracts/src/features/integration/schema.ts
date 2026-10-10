import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { companyFieldsSchema, companySchema } from "../company/schema.js";
import {
  EIntegrationSubmissionStatus,
  EIntegrationType,
} from "./enum.js";

/**
 * The integration itself — provider, token state and whether it is on.
 *
 * Its company/tax profile is no longer nine duplicated columns: it points at
 * one `SELLER` company, which is the identity the business files under. Unlike
 * a client or a business company, an integration's NTN is not constrained — a
 * business may file under the same number with more than one authority.
 */
export const businessIntegrationSchema = z.object({
  id: z.string().uuid(),
  businessId: z.string().uuid(),
  type: z.nativeEnum(EIntegrationType),
  isEnabled: z.boolean(),
  /** PRA's POS registration number. Only PRA uses it. */
  posId: z.string().nullish(),
  companyId: z.string().uuid().nullable(),
  /** The seller profile itself, when the caller asked for it. */
  company: companySchema.nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/**
 * No `isEnabled` on create or update: a business owner sets up an integration
 * but does not switch it on or off. That is the platform owner's call, made
 * through `PATCH /business-integrations/:id/enable` and `/disable`.
 */
/** PRA's POS registration number — digits only (PRA types it `bigint`). */
const posIdSchema = z
  .string()
  .trim()
  .regex(/^\d{1,18}$/, "POS ID must be a number");

export const createBusinessIntegrationSchema = z.object({
  businessId: z.string().uuid(),
  type: z.nativeEnum(EIntegrationType),
  token: z.string().min(1).max(512).optional(),
  posId: posIdSchema.nullable().optional(),
  /** The seller profile to file under. Omit to reuse the business's company. */
  company: companyFieldsSchema.optional(),
});

export const updateBusinessIntegrationSchema = z.object({
  token: z.string().min(1).max(512).nullable().optional(),
  posId: posIdSchema.nullable().optional(),
  company: companyFieldsSchema.optional(),
});

/**
 * Integrate / edit-integration form — provider, token and, for PRA, the POS
 * ID. On edit, a blank token keeps the stored one. The company profile is
 * edited through the company form.
 */
export const createBusinessIntegrationFormSchema = z.object({
  businessId: field(z.string().uuid(), { type: "hidden", order: 1 }),
  type: field(z.nativeEnum(EIntegrationType), {
    type: "select",
    label: "Provider",
    required: true,
    order: 2,
    options: Object.values(EIntegrationType).map((value) => ({
      label: value,
      value,
    })),
  }),
  token: field(z.string().max(512).optional(), {
    type: "password",
    label: "Token",
    order: 3,
  }),
  posId: field(
    z
      .string()
      .trim()
      .regex(/^\d{0,18}$/, "POS ID must be a number")
      .nullish(),
    { type: "text", label: "POS ID", order: 4 },
  ),
});

export const businessIntegrationListQuerySchema = querySchema.extend({
  businessId: z.string().uuid().optional(),
  type: z.nativeEnum(EIntegrationType).optional(),
});

export const billingIntegrationStatusSchema = z.object({
  id: z.string().uuid(),
  billingId: z.string().uuid(),
  type: z.nativeEnum(EIntegrationType),
  status: z.nativeEnum(EIntegrationSubmissionStatus),
  submittedAt: timestampSchema.nullable(),
  invoices: z.array(z.string()).nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const billingIntegrationStatusListQuerySchema = querySchema.extend({
  billingId: z.string().uuid().optional(),
  type: z.nativeEnum(EIntegrationType).optional(),
  status: z.nativeEnum(EIntegrationSubmissionStatus).optional(),
});
