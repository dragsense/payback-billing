import type { z } from "zod";
import type { clientSubscriptionBillingSchema } from "./schema.js";

export interface IClientSubscriptionBilling
  extends z.infer<typeof clientSubscriptionBillingSchema> {}
