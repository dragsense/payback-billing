import { z } from "zod";
import { ESubscriptionAssignmentStatus } from "../../subscription/enum.js";

export const clientDashboardSubscriptionSchema = z.object({
  id: z.string(),
  planTitle: z.string(),
  status: z.nativeEnum(ESubscriptionAssignmentStatus),
  isTrialActive: z.boolean(),
  trialEndsAt: z.string().nullable(),
  accessUntil: z.string().nullable(),
  price: z.number().nullable(),
  billingFrequency: z.string().nullable(),
});

export const clientDashboardInvoiceSchema = z.object({
  id: z.string(),
  title: z.string(),
  amount: z.number(),
  status: z.string(),
  issueDate: z.string(),
  dueDate: z.string(),
});

export const clientDashboardStatsSchema = z.object({
  subscription: clientDashboardSubscriptionSchema.nullable(),
  outstandingBalance: z.number(),
  recentInvoices: z.array(clientDashboardInvoiceSchema),
});
