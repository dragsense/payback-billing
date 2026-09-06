import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  clientSubscriptionBillingListQuerySchema,
  clientSubscriptionBillingSchema,
  createClientSubscriptionBillingSchema,
} from "./schema.js";

export interface IClientSubscriptionBilling
  extends z.infer<typeof clientSubscriptionBillingSchema> {}

export type TCreateClientSubscriptionBillingData = z.input<
  typeof createClientSubscriptionBillingSchema
>;
export type TClientSubscriptionBillingListQuery = z.infer<
  typeof clientSubscriptionBillingListQuerySchema
>;

export type TCreateClientSubscriptionBillingResponse = IMessageResponse & {
  id: string;
};
