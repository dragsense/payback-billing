import type { z } from "zod";
import type {
  businessSubscriptionHistorySchema,
  businessSubscriptionSchema,
  portalAccessStatusSchema,
} from "./schema.js";

export interface IBusinessSubscription
  extends z.infer<typeof businessSubscriptionSchema> {}

export interface IBusinessSubscriptionHistory
  extends z.infer<typeof businessSubscriptionHistorySchema> {}

export interface IPortalAccessStatus
  extends z.infer<typeof portalAccessStatusSchema> {}
