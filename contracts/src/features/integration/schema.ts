import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";
import { companyFieldsSchema, companySchema } from "../company/schema";
import { ESubscriptionBillingCurrency } from "../subscription/enum";
import {
  EIntegrationEnvironment,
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
  /** Whether each token is saved — the tokens themselves are never returned. */
  hasToken: z.boolean().optional(),
  hasTestToken: z.boolean().optional(),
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
  posId: posIdSchema.nullable().optional(),
  /** The seller profile to file under. Omit to reuse the business's company. */
  company: companyFieldsSchema.optional(),
});

export const updateBusinessIntegrationSchema = z.object({
  currency: z.nativeEnum(ESubscriptionBillingCurrency).optional(),
  posId: posIdSchema.nullable().optional(),
  company: companyFieldsSchema.optional(),
});

/**
 * `PATCH /business-integrations/:id/token` — sets, or with `null` clears, one
 * of the integration's two tokens. Tokens are never part of the form.
 */
export const setBusinessIntegrationTokenSchema = z.object({
  environment: z.nativeEnum(EIntegrationEnvironment),
  token: z.string().trim().min(1).max(512).nullable(),
});

/**
 * Edit-integration form — provider, for PRA the POS ID, and the seller company
 * it files under. Tokens are set through their own action.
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

/** Integrate form — the same fields; tokens are added afterwards. */
export const createBusinessIntegrationFormSchema =
  updateBusinessIntegrationFormSchema;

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
  /** Which of the authority's accounts this row is for — one row each. */
  environment: z.nativeEnum(EIntegrationEnvironment),
  status: z.nativeEnum(EIntegrationSubmissionStatus).nullable(),
  /** The authority's currency when the rate was set. */
  currency: z.nativeEnum(ESubscriptionBillingCurrency).nullable(),
  /** Billing currency → `currency`. Null when the two are the same. */
  conversionRate: z.coerce.number().nullable(),
  submittedAt: timestampSchema.nullable(),
  invoices: z.array(z.string()).nullable(),
  /** The authority checked this invoice and accepted it. Reset on any edit. */
  verified: z.boolean(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const billingTaxFilingListQuerySchema = querySchema.extend({
  billingId: z.string().uuid().optional(),
  type: z.nativeEnum(EIntegrationType).optional(),
  status: z.nativeEnum(EIntegrationSubmissionStatus).optional(),
});
