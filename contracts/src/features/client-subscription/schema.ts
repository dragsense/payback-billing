import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { clientSubscriptionPlanSchema } from "../client-subscription-plan/schema.js";
import { businessIntegrationSchema } from "../integration/schema.js";
import { userSchema } from "../user/schema.js";

/**
 * Client's assignment to a plan — Payback `client_clientSubscriptions`.
 * No `client` relation field here (would circularly import `../client/schema.js`,
 * which already nests this schema as `clientSchema.subscription`).
 */
export const clientSubscriptionSchema = z.object({
  id: z.string().uuid(),
  clientId: z.string().uuid(),
  clientSubscriptionId: z.string().uuid(),
  isActive: z.boolean(),
  startDate: timestampSchema.nullish(),
  timezone: z.string().max(100).nullable(),
  /** When trial ends — first charge is scheduled at/after this instant. */
  trialEndsAt: timestampSchema.nullable().optional(),
  /** Paid-through date — access continues until this even after cancel. */
  accessUntil: timestampSchema.nullable().optional(),
  /** Which of the business's integrations (FBR/PRA/none) this client bills through. */
  businessIntegrationId: z.string().uuid().nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  clientSubscription: clientSubscriptionPlanSchema.nullish(),
  /** Minimal client shape for display; the full client schema would import circularly. */
  client: z
    .object({ id: z.string().uuid(), user: userSchema.nullish() })
    .nullish(),
  businessIntegration: businessIntegrationSchema.nullable().optional(),
});

export const createClientSubscriptionSchema = z.object({
  clientId: field(z.string().uuid(), {
    type: "hidden",
    order: 1,
  }),
  clientSubscriptionId: field(z.string().uuid(), {
    type: "select",
    label: "Plan",
    required: true,
    order: 2,
  }),
  timezone: field(z.string().min(1).max(100).optional().default("UTC"), {
    type: "text",
    label: "Timezone",
    order: 3,
  }),
  /** Defaults to now; admin assignment may schedule a future start. */
  startDate: field(timestampSchema.optional(), {
    type: "hidden",
    order: 4,
  }),
  /** Include plan signupFee on the first invoice (Payback). */
  includeSignupFee: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Include signup fee",
    order: 5,
  }),
  /** Which of the business's integrations (FBR/PRA/none) this client bills through. */
  businessIntegrationId: field(
    z.preprocess(
      (v) => (v === "" || v === undefined ? null : v),
      z.string().uuid().nullable().optional().default(null),
    ),
    {
      type: "select",
      label: "Integration",
      order: 6,
    },
  ),
});

export const activateClientSubscriptionSchema = z.object({
  includeSignupFee: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Include signup fee",
    order: 1,
  }),
});

/** Switch to a different plan; unused paid time on the old plan is credited. */
export const upgradeClientSubscriptionSchema = z.object({
  clientSubscriptionId: field(z.string().uuid(), {
    type: "select",
    label: "Plan",
    required: true,
    order: 1,
  }),
  timezone: field(z.string().min(1).max(100).optional(), {
    type: "text",
    label: "Timezone",
    order: 2,
  }),
  includeSignupFee: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Include signup fee",
    order: 3,
  }),
});

export const clientSubscriptionListQuerySchema = querySchema.extend({
  clientId: z.string().uuid().optional(),
  isActive: z.coerce.boolean().optional(),
});
