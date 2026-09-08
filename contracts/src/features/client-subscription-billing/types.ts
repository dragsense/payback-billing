import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  clientSubscriptionBillingListQuerySchema,
  createClientSubscriptionBillingSchema,
} from "./schema.js";

export type TCreateClientSubscriptionBillingData = z.input<
  typeof createClientSubscriptionBillingSchema
>;
export type TClientSubscriptionBillingListQuery = z.infer<
  typeof clientSubscriptionBillingListQuerySchema
>;

export type TCreateClientSubscriptionBillingResponse = IMessageResponse & {
  id: string;
};
