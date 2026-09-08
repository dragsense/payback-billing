import type { z } from "zod";
import type { businessSubscriptionBillingSchema } from "./schema.js";

export interface IBusinessSubscriptionBilling
  extends z.infer<typeof businessSubscriptionBillingSchema> {}
