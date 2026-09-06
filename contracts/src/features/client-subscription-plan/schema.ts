import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
import { ESubscriptionBillingCurrency } from "../subscription/enum.js";
import {
  EClientSubscriptionBillingFrequency,
  EClientSubscriptionExpiry,
  EPaymentPreference,
} from "./enum.js";

const jsonArraySchema = z.array(z.record(z.string(), z.unknown()));

/**
 * Client subscription plan (catalog) — Payback `clientSubscriptions`.
 * FBR fields (saleType/uoM/hsCode/taxRate/sroNo/itemNo/extraTax/furtherTax/
 * stWithheldAtSource) exist on the row but are not exposed here, matching
 * the `subscriptions` contract (defaults only, not API-managed yet).
 */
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
  accessHours: jsonArraySchema.nullable(),
  accessFeatures: jsonArraySchema.nullable(),
  termsAndConditions: z.string().nullable(),
  billingCurrency: z.nativeEnum(ESubscriptionBillingCurrency),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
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
  accessHours: jsonArraySchema.nullable().optional().default(null),
  accessFeatures: jsonArraySchema.nullable().optional().default(null),
  termsAndConditions: z.string().max(20000).nullable().optional().default(null),
  billingCurrency: z
    .nativeEnum(ESubscriptionBillingCurrency)
    .optional()
    .default(ESubscriptionBillingCurrency.USD),
});

export const updateClientSubscriptionPlanSchema =
  createClientSubscriptionPlanSchema.partial();

export const clientSubscriptionPlanListQuerySchema = listQuerySchema.extend({
  enabled: z.coerce.boolean().optional(),
});
