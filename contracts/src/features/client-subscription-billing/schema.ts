import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { billingSchema } from "../billing/schema.js";

/** Billing link — Payback `client_clientSubscription_billings`. */
export const clientSubscriptionBillingSchema = z.object({
  id: z.string().uuid(),
  clientSubscriptionId: z.string().uuid(),
  billingId: z.string().uuid(),
  initiatedAt: timestampSchema,
  timezone: z.string().max(100).nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  billing: billingSchema.nullish(),
});

export const createClientSubscriptionBillingSchema = z.object({
  clientSubscriptionId: z.string().uuid(),
  billingId: z.string().uuid(),
  timezone: z.string().min(1).max(100).nullable().optional(),
  initiatedAt: z.coerce.date().optional(),
});

export const clientSubscriptionBillingListQuerySchema = querySchema.extend({
  clientSubscriptionId: z.string().uuid().optional(),
  billingId: z.string().uuid().optional(),
});
