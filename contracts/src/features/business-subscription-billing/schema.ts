import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
import { ESubscriptionFrequency } from "../subscription/enum.js";

export const businessSubscriptionBillingSchema = z.object({
  id: z.string().uuid(),
  businessSubscriptionId: z.string().uuid(),
  billingId: z.string().uuid(),
  initiatedAt: z.string().datetime(),
  timezone: z.string().max(100).nullable(),
  selectedFrequency: z.nativeEnum(ESubscriptionFrequency),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createBusinessSubscriptionBillingSchema = z.object({
  businessSubscriptionId: z.string().uuid(),
  billingId: z.string().uuid(),
  timezone: z.string().min(1).max(100).nullable().optional(),
  selectedFrequency: z.nativeEnum(ESubscriptionFrequency),
  initiatedAt: z.coerce.date().optional(),
});

export const businessSubscriptionBillingListQuerySchema = listQuerySchema.extend(
  {
    businessSubscriptionId: z.string().uuid().optional(),
    billingId: z.string().uuid().optional(),
  },
);
