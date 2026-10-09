import { z } from "zod";
import { EBusinessStatus } from "../../business/enum";

/** One business the signed-in owner holds. */
export const ownerDashboardBusinessSchema = z.object({
  id: z.string(),
  name: z.string(),
  domain: z.string().nullable(),
  tenantId: z.string(),
  status: z.nativeEnum(EBusinessStatus),
  /** Title of the plan the business is actively subscribed to, if any. */
  planTitle: z.string().nullable(),
  createdAt: z.string(),
});

export const ownerDashboardStatsSchema = z.object({
  overview: z.object({
    totalBusinesses: z.number(),
    activeBusinesses: z.number(),
    suspendedBusinesses: z.number(),
    /** Businesses with an active platform subscription. */
    subscribedBusinesses: z.number(),
  }),
  /** Invoices the platform has raised against the owner's companies. */
  billing: z.object({
    pending: z.number(),
    overdue: z.number(),
    paid: z.number(),
    /** What is still owed, one row per currency. */
    outstanding: z.array(z.object({ currency: z.string(), amount: z.number() })),
  }),
  /** Tax-authority integrations across the owner's businesses. */
  integrations: z.object({
    /** Integrations that are switched on. */
    enabled: z.number(),
    /** Integrations with a token saved — ready to file. */
    configured: z.number(),
  }),
  businesses: z.array(ownerDashboardBusinessSchema),
});
