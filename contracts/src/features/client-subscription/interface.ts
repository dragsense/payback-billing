import type { z } from "zod";
import type {
  clientSubscriptionHistorySchema,
  clientSubscriptionSchema,
} from "./schema.js";

export interface IClientSubscription
  extends z.infer<typeof clientSubscriptionSchema> {}

export interface IClientSubscriptionHistory
  extends z.infer<typeof clientSubscriptionHistorySchema> {}
