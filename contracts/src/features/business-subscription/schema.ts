import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
import { ESubscriptionFrequency } from "../subscription/enum.js";

export const businessSubscriptionSchema = z.object({
  id: z.string().uuid(),
  businessId: z.string().uuid(),
  subscriptionId: z.string().uuid(),
  isActive: z.boolean(),
  selectedFrequency: z.nativeEnum(ESubscriptionFrequency).nullable(),
  timezone: z.string().max(100).nullable(),
  trialEndsAt: z.string().datetime().nullable().optional(),
  /** Paid-through date — access continues until this even after cancel. */
  accessUntil: z.string().datetime().nullable().optional(),
  /** Which of the business's own integrations (FBR/PRA/none) this bills through. */
  businessIntegrationId: z.string().uuid().nullable().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createBusinessSubscriptionSchema = z.object({
  businessId: z.string().uuid(),
  subscriptionId: z.string().uuid(),
  selectedFrequency: z.nativeEnum(ESubscriptionFrequency).nullable().optional(),
  timezone: z.string().min(1).max(100).optional().default("UTC"),
  isActive: z.boolean().optional().default(false),
  /** When activating, include plan integrationFee on the first invoice (Payback). */
  includeIntegrationFee: z.boolean().optional().default(false),
  /** Which of the business's own integrations (FBR/PRA/none) this bills through. */
  businessIntegrationId: z.string().uuid().nullable().optional().default(null),
});

export const activateBusinessSubscriptionSchema = z.object({
  includeIntegrationFee: z.boolean().optional().default(false),
});

/** Switch to a different plan; unused paid time on the old plan is credited. */
export const upgradeBusinessSubscriptionSchema = z.object({
  subscriptionId: z.string().uuid(),
  selectedFrequency: z.nativeEnum(ESubscriptionFrequency).nullable().optional(),
  includeIntegrationFee: z.boolean().optional().default(false),
});

export const businessSubscriptionListQuerySchema = listQuerySchema.extend({
  businessId: z.string().uuid().optional(),
});
