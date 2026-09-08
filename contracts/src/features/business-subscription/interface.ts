import type { z } from "zod";
import type { businessSubscriptionSchema } from "./schema.js";

export interface IBusinessSubscription
  extends z.infer<typeof businessSubscriptionSchema> {}
