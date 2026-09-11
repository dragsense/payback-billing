import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  createSubscriptionSchema,
  subscriptionListQuerySchema,
  updateSubscriptionSchema,
} from "./schema.js";
import type { ISubscription } from "./interface.js";

export type TCreateSubscriptionData = z.infer<typeof createSubscriptionSchema>;
export type TUpdateSubscriptionData = z.infer<typeof updateSubscriptionSchema>;
export type TSubscriptionListQuery = z.infer<typeof subscriptionListQuerySchema>;

/** Create only — message + created plan. */
export type TCreateSubscriptionResponse = IMessageResponse & {
  subscription: ISubscription;
};
