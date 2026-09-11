import type { z } from "zod";
import type { subscriptionSchema } from "./schema.js";

export interface ISubscription extends z.infer<typeof subscriptionSchema> {}
