import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { businessSchema } from "../business/schema.js";
import { businessIntegrationSchema } from "../integration/schema.js";
import { subscriptionSchema } from "../subscription/schema.js";
import { ESubscriptionFrequency } from "../subscription/enum.js";

export const businessSubscriptionSchema = z.object({
  id: z.string().uuid(),
  businessId: z.string().uuid(),
  subscriptionId: z.string().uuid(),
  isActive: z.boolean(),
  selectedFrequency: z.nativeEnum(ESubscriptionFrequency).nullish(),
  timezone: z.string().max(100).nullish(),
  trialEndsAt: timestampSchema.nullable().optional(),
  /** Paid-through date — access continues until this even after cancel. */
  accessUntil: timestampSchema.nullable().optional(),
  /** Which of the business's own integrations (FBR/PRA/none) this bills through. */
  businessIntegrationId: z.string().uuid().nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  business: businessSchema.nullish(),
  subscription: subscriptionSchema.nullish(),
  businessIntegration: businessIntegrationSchema.nullable().optional(),
});

export const createBusinessSubscriptionSchema = z.object({
  businessId: field(z.string().uuid(), {
    type: "hidden",
    order: 1,
  }),
  subscriptionId: field(z.string().uuid(), {
    type: "select",
    label: "Plan",
    required: true,
    order: 2,
  }),
  selectedFrequency: field(
    z.nativeEnum(ESubscriptionFrequency).nullable().optional(),
    {
      type: "select",
      label: "Frequency",
      order: 3,
      options: Object.values(ESubscriptionFrequency).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  timezone: field(z.string().min(1).max(100).optional().default("UTC"), {
    type: "text",
    label: "Timezone",
    order: 4,
  }),
  isActive: field(z.boolean().optional().default(false), {
    type: "hidden",
    order: 5,
  }),
  /** When activating, include plan integrationFee on the first invoice (Payback). */
  includeIntegrationFee: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Include integration fee",
    order: 6,
  }),
  /** Which of the business's own integrations (FBR/PRA/none) this bills through. */
  businessIntegrationId: field(
    z.preprocess(
      (v) => (v === "" || v === undefined ? null : v),
      z.string().uuid().nullable().optional().default(null),
    ),
    {
      type: "select",
      label: "Integration",
      order: 7,
    },
  ),
});

export const activateBusinessSubscriptionSchema = z.object({
  includeIntegrationFee: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Include integration fee",
    order: 1,
  }),
});

/** Switch to a different plan; unused paid time on the old plan is credited. */
export const upgradeBusinessSubscriptionSchema = z.object({
  subscriptionId: field(z.string().uuid(), {
    type: "select",
    label: "Plan",
    required: true,
    order: 1,
  }),
  selectedFrequency: field(
    z.nativeEnum(ESubscriptionFrequency).nullable().optional(),
    {
      type: "select",
      label: "Frequency",
      order: 2,
      options: Object.values(ESubscriptionFrequency).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  includeIntegrationFee: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Include integration fee",
    order: 3,
  }),
});

export const businessSubscriptionListQuerySchema = querySchema.extend({
  businessId: z.string().uuid().optional(),
});
