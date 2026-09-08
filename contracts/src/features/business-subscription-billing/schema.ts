import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { billingSchema } from "../billing/schema.js";
import { ESubscriptionFrequency } from "../subscription/enum.js";

export const businessSubscriptionBillingSchema = z.object({
  id: z.string().uuid(),
  businessSubscriptionId: z.string().uuid(),
  billingId: z.string().uuid(),
  initiatedAt: timestampSchema,
  timezone: z.string().max(100).nullish(),
  selectedFrequency: z.nativeEnum(ESubscriptionFrequency),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  billing: billingSchema.nullish(),
});

export const createBusinessSubscriptionBillingSchema = z.object({
  businessSubscriptionId: z.string().uuid(),
  billingId: z.string().uuid(),
  timezone: z.string().min(1).max(100).nullable().optional(),
  selectedFrequency: z.nativeEnum(ESubscriptionFrequency),
  initiatedAt: z.coerce.date().optional(),
});

export const businessSubscriptionBillingListQuerySchema = querySchema.extend(
  {
    businessSubscriptionId: z.string().uuid().optional(),
    billingId: z.string().uuid().optional(),
  },
);
