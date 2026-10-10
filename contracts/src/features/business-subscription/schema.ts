import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { businessSchema } from "../business/schema.js";
import { subscriptionSchema } from "../subscription/schema.js";
import {
  ESubscriptionAssignmentStatus,
  ESubscriptionFrequency,
  ESubscriptionStatus,
} from "../subscription/enum.js";

export const businessSubscriptionSchema = z.object({
  id: z.string().uuid(),
  businessId: z.string().uuid(),
  subscriptionId: z.string().uuid(),
  status: z.nativeEnum(ESubscriptionAssignmentStatus),
  selectedFrequency: z.nativeEnum(ESubscriptionFrequency).nullish(),
  timezone: z.string().max(100).nullish(),
  trialEndsAt: timestampSchema.nullable().optional(),
  /** Paid-through date — access continues until this even after cancel. */
  accessUntil: timestampSchema.nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  business: businessSchema.nullish(),
  subscription: subscriptionSchema.nullish(),
});

/**
 * `POST /business-subscriptions/activate` — creates the business's single
 * subscription row, or switches the existing one to this plan and activates it.
 */
export const activateBusinessSubscriptionSchema = z.object({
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
  // No `timezone`: the server takes it from the `X-Timezone` header.
  /** Include plan integrationFee on the first invoice (Payback). */
  includeIntegrationFee: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Include integration fee",
    order: 6,
  }),
});


/**
 * One row of `business_subscription_history` — an append-only status timeline
 * written by `BusinessSubscriptionHistoryService.append()`.
 */
export const businessSubscriptionHistorySchema = z.object({
  id: z.string().uuid(),
  businessSubscriptionId: z.string().uuid(),
  status: z.nativeEnum(ESubscriptionStatus),
  source: z.string().max(100),
  message: z.string().max(255).nullish(),
  metadata: z.record(z.unknown()).nullish(),
  occurredAt: timestampSchema.nullable().optional(),
  startDate: timestampSchema,
  endDate: timestampSchema.nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  businessSubscription: businessSubscriptionSchema.nullish(),
});

/**
 * `GET /business-subscription-history`.
 *
 * `businessId` returns the business's whole timeline across every subscription
 * it has ever had; `businessSubscriptionId` narrows to a single subscription.
 * Both are optional and may be combined.
 */
export const businessSubscriptionHistoryListQuerySchema = querySchema.extend({
  businessId: z.string().uuid().optional(),
  businessSubscriptionId: z.string().uuid().optional(),
  status: z.nativeEnum(ESubscriptionStatus).optional(),
});

/** Why a business portal (admin / staff / client) is blocked. */
export enum EPortalAccessReason {
  BUSINESS_NOT_FOUND = "BUSINESS_NOT_FOUND",
  TENANT_MISMATCH = "TENANT_MISMATCH",
  OWNER_INACTIVE = "OWNER_INACTIVE",
  SUBSCRIPTION_INACTIVE = "SUBSCRIPTION_INACTIVE",
  /** The staff member or client has had their own portal access switched off. */
  PORTAL_ACCESS_DISABLED = "PORTAL_ACCESS_DISABLED",
}

/**
 * `GET /business-subscriptions/me/portal-status` — whether the signed-in
 * business user's portal is open (resolved from the subdomain's business).
 */
export const portalAccessStatusSchema = z.object({
  hasAccess: z.boolean(),
  reason: z.nativeEnum(EPortalAccessReason).nullable(),
  businessName: z.string().nullable(),
  isTrialActive: z.boolean(),
  accessUntil: timestampSchema.nullable(),
});
