import type { z } from "zod";
import type { clientSubscriptionSchema } from "./schema.js";

export interface IClientSubscription
  extends z.infer<typeof clientSubscriptionSchema> {}
