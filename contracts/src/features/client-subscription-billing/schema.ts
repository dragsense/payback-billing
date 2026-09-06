import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";

/** Billing link — Payback `client_clientSubscription_billings`. */
export const clientSubscriptionBillingSchema = z.object({
  id: z.string().uuid(),
  clientSubscriptionId: z.string().uuid(),
  billingId: z.string().uuid(),
  initiatedAt: z.string().datetime(),
  timezone: z.string().max(100).nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createClientSubscriptionBillingSchema = z.object({
  clientSubscriptionId: z.string().uuid(),
  billingId: z.string().uuid(),
  timezone: z.string().min(1).max(100).nullable().optional(),
  initiatedAt: z.coerce.date().optional(),
});

export const clientSubscriptionBillingListQuerySchema = listQuerySchema.extend({
  clientSubscriptionId: z.string().uuid().optional(),
  billingId: z.string().uuid().optional(),
});
