import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";
import { companyFieldsSchema, companySchema } from "../company/schema";
import { ESubscriptionBillingCurrency } from "../subscription/enum";
import {
  EIntegrationSubmissionStatus,
  EIntegrationType,
} from "./enum";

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
  /** The currency amounts are filed in with this authority. */
  currency: z.nativeEnum(ESubscriptionBillingCurrency),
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
  /** Defaults to USD. */
  currency: z.nativeEnum(ESubscriptionBillingCurrency).optional(),
  token: z.string().min(1).max(512).optional(),
  posId: posIdSchema.nullable().optional(),
  /** The seller profile to file under. Omit to reuse the business's company. */
  company: companyFieldsSchema.optional(),
});

export const updateBusinessIntegrationSchema = z.object({
  currency: z.nativeEnum(ESubscriptionBillingCurrency).optional(),
  token: z.string().min(1).max(512).nullable().optional(),
  posId: posIdSchema.nullable().optional(),
  company: companyFieldsSchema.optional(),
});

/**
 * Edit-integration form — provider, token, for PRA the POS ID, and the seller
 * company it files under. A blank token keeps the stored one.
 */
export const updateBusinessIntegrationFormSchema = z.object({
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
  currency: field(
    z
      .nativeEnum(ESubscriptionBillingCurrency)
      .default(ESubscriptionBillingCurrency.USD),
    {
      type: "select",
      label: "Tax currency",
      required: true,
      order: 3,
      options: Object.values(ESubscriptionBillingCurrency).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  token: field(z.string().max(512).optional(), {
    type: "password",
    label: "Token",
    order: 4,
  }),
  posId: field(
    z
      .string()
      .trim()
      .regex(/^\d{0,18}$/, "POS ID must be a number")
      .nullish(),
    { type: "text", label: "POS ID", order: 5 },
  ),
  company: companyFieldsSchema,
});

/** Integrate form — as the edit form; the token can be added later. */
export const createBusinessIntegrationFormSchema =
  updateBusinessIntegrationFormSchema.extend({
    token: field(z.string().max(512).optional(), {
      type: "password",
      label: "Token",
      order: 3,
    }),
  });

export const businessIntegrationListQuerySchema = querySchema.extend({
  businessId: z.string().uuid().optional(),
  type: z.nativeEnum(EIntegrationType).optional(),
});

/**
 * One billing filed, or to be filed, with one authority. The row is written
 * when the billing is created for that authority, so its rate is fixed before
 * the first submission; `status` stays null until one is attempted.
 */
export const billingTaxFilingSchema = z.object({
  id: z.string().uuid(),
  billingId: z.string().uuid(),
  type: z.nativeEnum(EIntegrationType),
  status: z.nativeEnum(EIntegrationSubmissionStatus).nullable(),
  /** The authority's currency when the rate was set. */
  currency: z.nativeEnum(ESubscriptionBillingCurrency).nullable(),
  /** Billing currency → `currency`. Null when the two are the same. */
  conversionRate: z.coerce.number().nullable(),
  submittedAt: timestampSchema.nullable(),
  invoices: z.array(z.string()).nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const billingTaxFilingListQuerySchema = querySchema.extend({
  billingId: z.string().uuid().optional(),
  type: z.nativeEnum(EIntegrationType).optional(),
  status: z.nativeEnum(EIntegrationSubmissionStatus).optional(),
});
