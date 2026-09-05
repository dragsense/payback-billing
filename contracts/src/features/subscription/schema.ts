import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
import {
  ESubscriptionBillingCurrency,
  ESubscriptionFeatures,
  ESubscriptionFrequency,
  ESubscriptionStatus,
} from "./enum.js";

const featureSchema = z.nativeEnum(ESubscriptionFeatures);
const frequencySchema = z.nativeEnum(ESubscriptionFrequency);

export const subscriptionSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(255),
  description: z.string().nullable(),
  status: z.nativeEnum(ESubscriptionStatus),
  sortOrder: z.number().int().nullable(),
  color: z.string().max(7).nullable(),
  price: z.coerce.number(),
  discountPercentage: z.number().int().nullable(),
  integrationFee: z.coerce.number().nullable(),
  yearlyDiscount: z.number().int().nullable(),
  frequency: z.array(frequencySchema).min(1),
  features: z.array(featureSchema),
  autoRenewal: z.boolean(),
  trialPeriod: z.number().int().nullable(),
  billingCurrency: z.nativeEnum(ESubscriptionBillingCurrency),
  sendBillingsToFBR: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

/** Create body — defaults live here; service passes through. */
export const createSubscriptionSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().max(5000).nullable().optional().default(null),
  status: z
    .nativeEnum(ESubscriptionStatus)
    .optional()
    .default(ESubscriptionStatus.ACTIVE),
  sortOrder: z.coerce.number().int().min(0).nullable().optional().default(null),
  color: z
    .string()
    .regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
    .nullable()
    .optional()
    .default(null),
  price: z.coerce.number().min(0),
  discountPercentage: z.coerce
    .number()
    .int()
    .min(0)
    .max(100)
    .nullable()
    .optional()
    .default(null),
  integrationFee: z.coerce.number().min(0).nullable().optional().default(null),
  yearlyDiscount: z.coerce
    .number()
    .int()
    .min(0)
    .max(100)
    .nullable()
    .optional()
    .default(null),
  frequency: z
    .array(frequencySchema)
    .min(1)
    .default([ESubscriptionFrequency.MONTHLY]),
  features: z.array(featureSchema).optional().default([]),
  autoRenewal: z.boolean().optional().default(false),
  trialPeriod: z.coerce.number().int().min(0).nullable().optional().default(null),
  billingCurrency: z
    .nativeEnum(ESubscriptionBillingCurrency)
    .optional()
    .default(ESubscriptionBillingCurrency.USD),
  sendBillingsToFBR: z.boolean().optional().default(false),
});

export const updateSubscriptionSchema = createSubscriptionSchema.partial();

export const subscriptionListQuerySchema = listQuerySchema;
