import { z } from "zod";
import { ESubscriptionAssignmentStatus } from "../../subscription/enum";

export const clientDashboardSubscriptionSchema = z.object({
  id: z.string(),
  planTitle: z.string(),
  status: z.nativeEnum(ESubscriptionAssignmentStatus),
  isTrialActive: z.boolean(),
  trialEndsAt: z.string().nullable(),
  accessUntil: z.string().nullable(),
  price: z.number().nullable(),
  /** Currency the plan is priced in. */
  billingCurrency: z.string().nullable(),
  billingFrequency: z.string().nullable(),
});

export const clientDashboardInvoiceSchema = z.object({
  id: z.string(),
  title: z.string(),
  amount: z.number(),
  /** The invoice's own currency; the amount is in it. */
  billingCurrency: z.string().nullable(),
  status: z.string(),
  issueDate: z.string(),
  dueDate: z.string(),
});

/** One of the client's own active plans, by when it next renews. */
export const clientDashboardRenewalSchema = z.object({
  id: z.string(),
  planTitle: z.string(),
  /** Paid through this date — the next renewal. */
  accessUntil: z.string().nullable(),
  price: z.number().nullable(),
  billingCurrency: z.string().nullable(),
});

export const clientDashboardStatsSchema = z.object({
  /** The signed-in user's client record — `null` when they have none. */
  clientId: z.string().nullable(),
  /** Whether this client may cancel their own subscription from the portal. */
  canCancelSubscription: z.boolean().optional(),
  /** The most recently started active plan — a client may hold several. */
  subscription: clientDashboardSubscriptionSchema.nullable(),
  /** How many active plans the client holds in all. */
  activeSubscriptions: z.number().int().nonnegative(),
  outstandingBalance: z.number(),
  /**
   * What is still owed, one row per billing currency that has a balance —
   * amounts in different currencies are never added together.
   */
  outstandingByCurrency: z.array(
    z.object({ currency: z.string(), amount: z.number() }),
  ),
  /** The client's own active plans, soonest renewal first. */
  upcomingRenewals: z.array(clientDashboardRenewalSchema),
  recentInvoices: z.array(clientDashboardInvoiceSchema),
});
