import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import {
  EIntegrationSubmissionStatus,
  EIntegrationType,
} from "./enum.js";

/**
 * New for payback-billing (no old Payback equivalent) — carries its own
 * company/tax profile per integration, mirroring `company_information`,
 * since a business may register separately with FBR vs PRA.
 */
export const businessIntegrationSchema = z.object({
  id: z.string().uuid(),
  businessId: z.string().uuid(),
  type: z.nativeEnum(EIntegrationType),
  isEnabled: z.boolean(),
  ntn: z.string().nullable().optional(),
  companyName: z.string().nullable().optional(),
  companyAddress: z.string().nullable().optional(),
  companyPhoneNumber: z.string().nullable().optional(),
  companyProvince: z.string().nullable().optional(),
  companyCountry: z.string().nullable().optional(),
  companyLogoId: z.string().uuid().nullable().optional(),
  isRegistered: z.boolean().optional(),
  bankNotes: z.string().nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

const integrationCompanyFieldsSchema = z.object({
  ntn: z.string().max(50).nullable().optional(),
  companyName: z.string().max(255).nullable().optional(),
  companyAddress: z.string().nullable().optional(),
  companyPhoneNumber: z.string().max(20).nullable().optional(),
  companyProvince: z.string().nullable().optional(),
  companyCountry: z.string().nullable().optional(),
  companyLogoId: z.string().uuid().nullable().optional(),
  isRegistered: z.boolean().optional(),
  bankNotes: z.string().nullable().optional(),
});

export const createBusinessIntegrationSchema = z
  .object({
    businessId: z.string().uuid(),
    type: z.nativeEnum(EIntegrationType),
    token: z.string().min(1).max(512).optional(),
    isEnabled: z.boolean().optional().default(true),
  })
  .and(integrationCompanyFieldsSchema);

export const updateBusinessIntegrationSchema = z
  .object({
    token: z.string().min(1).max(512).nullable().optional(),
    isEnabled: z.boolean().optional(),
  })
  .and(integrationCompanyFieldsSchema);

/** Flat connect-integration UI (provider + token only). */
export const createBusinessIntegrationFormSchema = z.object({
  businessId: field(z.string().uuid(), {
    type: "hidden",
    order: 1,
  }),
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
  token: field(z.string().min(1).max(512), {
    type: "password",
    label: "Token",
    required: true,
    order: 3,
  }),
  isEnabled: field(z.boolean().optional().default(true), {
    type: "hidden",
    order: 4,
  }),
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
