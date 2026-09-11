import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { fileUploadSchema } from "../file-upload/schema.js";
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
  companyLogo: fileUploadSchema.nullable().optional(),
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

const optionalText = (max?: number) =>
  z.preprocess(
    (v) => (v === "" || v === undefined ? null : v),
    (max ? z.string().max(max) : z.string()).nullable().optional(),
  );

/**
 * Integrate / edit-integration form — provider, token and the integration's
 * own company/tax profile. On edit, a blank token keeps the stored one.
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
  ntn: field(optionalText(50), { type: "text", label: "NTN", order: 4 }),
  companyName: field(optionalText(255), {
    type: "text",
    label: "Company name",
    order: 5,
  }),
  companyPhoneNumber: field(optionalText(20), {
    type: "text",
    label: "Phone number",
    order: 6,
  }),
  companyProvince: field(optionalText(), {
    type: "text",
    label: "Province",
    order: 7,
  }),
  companyCountry: field(optionalText(), {
    type: "text",
    label: "Country",
    order: 8,
  }),
  companyAddress: field(optionalText(), {
    type: "textarea",
    label: "Address",
    order: 9,
  }),
  companyLogoId: field(z.string().uuid().nullable().optional(), {
    type: "hidden",
    order: 10,
  }),
  bankNotes: field(optionalText(), {
    type: "textarea",
    label: "Bank notes",
    order: 11,
  }),
  isRegistered: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Registered",
    order: 12,
  }),
  isEnabled: field(z.boolean().optional().default(true), {
    type: "switch",
    label: "Enabled",
    order: 13,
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
