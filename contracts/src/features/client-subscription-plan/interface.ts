import type { z } from "zod";
import type { clientSubscriptionPlanSchema } from "./schema";

export interface IClientSubscriptionPlan
  extends z.infer<typeof clientSubscriptionPlanSchema> {}
