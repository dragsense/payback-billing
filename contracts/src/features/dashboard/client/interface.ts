import type { z } from "zod";
import type {
  clientDashboardStatsSchema,
  clientDashboardSubscriptionSchema,
  clientDashboardInvoiceSchema,
} from "./schema.js";

export interface IClientDashboardStats extends z.infer<typeof clientDashboardStatsSchema> {}
export interface IClientDashboardSubscription extends z.infer<typeof clientDashboardSubscriptionSchema> {}
export interface IClientDashboardInvoice extends z.infer<typeof clientDashboardInvoiceSchema> {}
