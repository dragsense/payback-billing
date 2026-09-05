import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  businessSubscriptionBillingListQuerySchema,
  businessSubscriptionBillingSchema,
  createBusinessSubscriptionBillingSchema,
} from "./schema.js";

export interface IBusinessSubscriptionBilling
  extends z.infer<typeof businessSubscriptionBillingSchema> {}

export type TCreateBusinessSubscriptionBillingData = z.input<
  typeof createBusinessSubscriptionBillingSchema
>;
export type TBusinessSubscriptionBillingListQuery = z.infer<
  typeof businessSubscriptionBillingListQuerySchema
>;

export type TCreateBusinessSubscriptionBillingResponse = IMessageResponse & {
  id: string;
};
