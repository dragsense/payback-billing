import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { ESubscriptionBillingCurrency } from "../subscription/enum.js";
import {
  EClientSubscriptionBillingFrequency,
  EClientSubscriptionExpiry,
  EPaymentPreference,
} from "./enum.js";

const jsonArraySchema = z.array(z.record(z.string(), z.unknown()));

/** Invoice tax fields copied onto every billing a client plan generates. */
const taxFieldsSchema = z.object({
  saleType: z.string().max(100).nullable().optional(),
  uoM: z.string().max(100).nullable().optional(),
  hsCode: z.string().max(50).nullable().optional(),
  taxRate: z.coerce.number().min(0).max(100).nullable().optional(),
  sroNo: z.string().max(100).nullable().optional(),
  itemNo: z.string().max(50).nullable().optional(),
  extraTax: z.coerce.number().min(0).max(100).nullable().optional(),
  furtherTax: z.coerce.number().min(0).max(100).nullable().optional(),
  stWithheldAtSource: z.coerce.number().min(0).max(100).nullable().optional(),
  fedPayable: z.coerce.number().min(0).max(100).nullable().optional(),
});

/** Client subscription plan (catalog) — Payback `clientSubscriptions`. */
export const clientSubscriptionPlanSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(255),
  description: z.string().nullable(),
  enabled: z.boolean(),
  sortOrder: z.number().int(),
  color: z.string().max(7).nullable(),
  price: z.coerce.number().nullable(),
  pricePeriod: z.number().int().nullable(),
  calculatedPrice: z.coerce.number().nullable(),
  signupFee: z.coerce.number().nullable(),
  cancellationFee: z.coerce.number().nullable(),
  discountPercentage: z.coerce.number().nullable(),
  /** Trial days before the first invoice — new for payback-billing. */
  trialPeriod: z.number().int().nullable(),
  billingFrequency: z.nativeEnum(EClientSubscriptionBillingFrequency).nullable(),
  expiry: z.nativeEnum(EClientSubscriptionExpiry).nullable(),
  paymentPreference: z.array(z.nativeEnum(EPaymentPreference)).nullable(),
  billingStartDay: z.number().int().nullable(),
  prorate: z.boolean(),
  annualFeeDate: z.string().max(5).nullable(),
  settings: z.record(z.string(), z.unknown()).nullable(),
  accessFeatures: jsonArraySchema.nullable(),
  termsAndConditions: z.string().nullable(),
  billingCurrency: z.nativeEnum(ESubscriptionBillingCurrency),
  saleType: z.string().nullable().optional(),
  uoM: z.string().nullable().optional(),
  hsCode: z.string().nullable().optional(),
  taxRate: z.coerce.number().nullable().optional(),
  sroNo: z.string().nullable().optional(),
  itemNo: z.string().nullable().optional(),
  /** Percentages (0–100), not flat amounts — as on a billing. */
  extraTax: z.number().nullable().optional(),
  furtherTax: z.number().nullable().optional(),
  stWithheldAtSource: z.number().nullable().optional(),
  /** When above zero it replaces sales tax. */
  fedPayable: z.number().nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const createClientSubscriptionPlanSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().max(5000).nullable().optional().default(null),
  enabled: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
  color: z
    .string()
    .regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
    .nullable()
    .optional()
    .default(null),
  price: z.coerce.number().min(0).nullable().optional().default(null),
  pricePeriod: z.coerce.number().int().min(1).nullable().optional().default(null),
  calculatedPrice: z.coerce.number().min(0).nullable().optional().default(null),
  signupFee: z.coerce.number().min(0).nullable().optional().default(0),
  cancellationFee: z.coerce.number().min(0).nullable().optional().default(0),
  discountPercentage: z.coerce
    .number()
    .min(0)
    .max(100)
    .nullable()
    .optional()
    .default(0),
  trialPeriod: z.coerce
    .number()
    .int()
    .min(0)
    .nullable()
    .optional()
    .default(null),
  billingFrequency: z
    .nativeEnum(EClientSubscriptionBillingFrequency)
    .nullable()
    .optional()
    .default(null),
  expiry: z.nativeEnum(EClientSubscriptionExpiry).nullable().optional().default(null),
  paymentPreference: z
    .array(z.nativeEnum(EPaymentPreference))
    .nullable()
    .optional()
    .default(null),
  billingStartDay: z.coerce
    .number()
    .int()
    .min(1)
    .max(31)
    .nullable()
    .optional()
    .default(null),
  prorate: z.boolean().optional().default(false),
  annualFeeDate: z.string().max(5).nullable().optional().default(null),
  settings: z.record(z.string(), z.unknown()).nullable().optional().default(null),
  accessFeatures: jsonArraySchema.nullable().optional().default(null),
  termsAndConditions: z.string().max(20000).nullable().optional().default(null),
  billingCurrency: z
    .nativeEnum(ESubscriptionBillingCurrency)
    .optional()
    .default(ESubscriptionBillingCurrency.USD),
}).merge(taxFieldsSchema);

export const updateClientSubscriptionPlanSchema =
  createClientSubscriptionPlanSchema.partial();

/** Client plan list filters — availability, cadence, currency, price band. */
export const clientSubscriptionPlanListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Plan title or description",
    order: 1,
  }),
  enabled: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "Enabled only",
    filter: "bool",
    order: 2,
  }),
  billingFrequency: field(
    z.nativeEnum(EClientSubscriptionBillingFrequency).optional(),
    {
      type: "select",
      label: "Billing frequency",
      filter: "eq",
      order: 3,
    },
  ),
  billingCurrency: field(z.nativeEnum(ESubscriptionBillingCurrency).optional(), {
    type: "select",
    label: "Currency",
    filter: "eq",
    order: 4,
  }),
  priceMin: field(z.coerce.number().optional(), {
    type: "number",
    label: "Min price",
    filter: "gte",
    filterColumn: "price",
    order: 5,
  }),
  priceMax: field(z.coerce.number().optional(), {
    type: "number",
    label: "Max price",
    filter: "lte",
    filterColumn: "price",
    order: 6,
  }),
});
