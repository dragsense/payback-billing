import type { z } from "zod";
import type {
  clientDashboardStatsSchema,
  clientDashboardSubscriptionSchema,
  clientDashboardInvoiceSchema,
} from "./schema.js";

export type IClientDashboardStats = z.infer<typeof clientDashboardStatsSchema>;
export type IClientDashboardSubscription = z.infer<
  typeof clientDashboardSubscriptionSchema
>;
export type IClientDashboardInvoice = z.infer<
  typeof clientDashboardInvoiceSchema
>;
