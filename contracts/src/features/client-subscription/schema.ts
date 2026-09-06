import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";

/** Client's assignment to a plan — Payback `client_clientSubscriptions`. */
export const clientSubscriptionSchema = z.object({
  id: z.string().uuid(),
  clientId: z.string().uuid(),
  clientSubscriptionId: z.string().uuid(),
  isActive: z.boolean(),
  startDate: z.string().datetime().nullable(),
  timezone: z.string().max(100).nullable(),
  /** When trial ends — first charge is scheduled at/after this instant. */
  trialEndsAt: z.string().datetime().nullable().optional(),
  /** Paid-through date — access continues until this even after cancel. */
  accessUntil: z.string().datetime().nullable().optional(),
  /** Which of the business's integrations (FBR/PRA/none) this client bills through. */
  businessIntegrationId: z.string().uuid().nullable().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createClientSubscriptionSchema = z.object({
  clientId: z.string().uuid(),
  clientSubscriptionId: z.string().uuid(),
  timezone: z.string().min(1).max(100).optional().default("UTC"),
  /** Defaults to now; admin assignment may schedule a future start. */
  startDate: z.string().datetime().optional(),
  /** Include plan signupFee on the first invoice (Payback). */
  includeSignupFee: z.boolean().optional().default(false),
  /** Which of the business's integrations (FBR/PRA/none) this client bills through. */
  businessIntegrationId: z.string().uuid().nullable().optional().default(null),
});

export const activateClientSubscriptionSchema = z.object({
  includeSignupFee: z.boolean().optional().default(false),
});

/** Switch to a different plan; unused paid time on the old plan is credited. */
export const upgradeClientSubscriptionSchema = z.object({
  clientSubscriptionId: z.string().uuid(),
  timezone: z.string().min(1).max(100).optional(),
  includeSignupFee: z.boolean().optional().default(false),
});

export const clientSubscriptionListQuerySchema = listQuerySchema.extend({
  clientId: z.string().uuid().optional(),
  isActive: z.coerce.boolean().optional(),
});
