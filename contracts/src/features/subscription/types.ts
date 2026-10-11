import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  createSubscriptionSchema,
  subscriptionListQuerySchema,
  updateSubscriptionSchema,
} from "./schema";
import type { ISubscription } from "./interface";

export type TCreateSubscriptionData = z.infer<typeof createSubscriptionSchema>;
export type TUpdateSubscriptionData = z.infer<typeof updateSubscriptionSchema>;
export type TSubscriptionListQuery = z.infer<typeof subscriptionListQuerySchema>;

/** Create only — message + created plan. */
export type TCreateSubscriptionResponse = IMessageResponse & {
  subscription: ISubscription;
};
