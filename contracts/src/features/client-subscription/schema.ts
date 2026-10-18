import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";
import { clientSubscriptionPlanSchema } from "../client-subscription-plan/schema";
import { userSchema } from "../user/schema";
import { EClientSubscriptionStatus } from "./enum";
import { ESubscriptionAssignmentStatus } from "../subscription/enum";

/**
 * Client's assignment to a plan — Payback `client_clientSubscriptions`.
 * No `client` relation field here (would circularly import `../client/schema.js`,
 * which already nests this schema as `clientSchema.subscription`).
 */
export const clientSubscriptionSchema = z.object({
  id: z.string().uuid(),
  clientId: z.string().uuid(),
  clientSubscriptionId: z.string().uuid(),
  status: z.nativeEnum(ESubscriptionAssignmentStatus),
  startDate: timestampSchema.nullish(),
  timezone: z.string().max(100).nullable(),
  /** When trial ends — first charge is scheduled at/after this instant. */
  trialEndsAt: timestampSchema.nullable().optional(),
  /** Paid-through date — access continues until this even after cancel. */
  accessUntil: timestampSchema.nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  clientSubscription: clientSubscriptionPlanSchema.nullish(),
  /** Minimal client shape for display; the full client schema would import circularly. */
  client: z
    .object({ id: z.string().uuid(), user: userSchema.nullish() })
    .nullish(),
});

/**
 * `POST /client-subscriptions/activate` — a client may hold several plans;
 * re-activates the (client, plan) row if it exists, otherwise creates it.
 */
export const activateClientSubscriptionSchema = z.object({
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
  /**
   * Plan change: the client's active subscription (row id) this one replaces.
   * It ends now and its unused paid time is credited on the new plan's first
   * invoice. Omit to add the plan alongside the client's others.
   */
  replacesId: field(z.string().uuid().optional(), {
    type: "hidden",
    order: 3,
  }),
  // No `timezone`: the server takes it from the `X-Timezone` header.
  /** Include plan signupFee on the first invoice (Payback). */
  includeSignupFee: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Include signup fee",
    order: 4,
  }),
});

/**
 * One row of `client_clientSubscription_history` — an append-only status
 * timeline written by `ClientSubscriptionHistoryService.append()`.
 */
export const clientSubscriptionHistorySchema = z.object({
  id: z.string().uuid(),
  clientClientSubscriptionId: z.string().uuid(),
  status: z.nativeEnum(EClientSubscriptionStatus),
  source: z.string().max(100),
  message: z.string().max(255).nullish(),
  metadata: z.record(z.unknown()).nullish(),
  occurredAt: timestampSchema.nullable().optional(),
  startDate: timestampSchema,
  endDate: timestampSchema.nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  clientSubscription: clientSubscriptionSchema.nullish(),
});

export const clientSubscriptionListQuerySchema = querySchema.extend({
  clientId: z.string().uuid().optional(),
  status: z.nativeEnum(ESubscriptionAssignmentStatus).optional(),
});

/** `GET /client-subscription-history`. */
export const clientSubscriptionHistoryListQuerySchema = querySchema.extend({
  clientId: z.string().uuid().optional(),
  clientClientSubscriptionId: z.string().uuid().optional(),
  status: z.nativeEnum(EClientSubscriptionStatus).optional(),
});
