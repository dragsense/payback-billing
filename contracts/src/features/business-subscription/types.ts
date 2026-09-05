import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  activateBusinessSubscriptionSchema,
  businessSubscriptionListQuerySchema,
  businessSubscriptionSchema,
  createBusinessSubscriptionSchema,
} from "./schema.js";

export interface IBusinessSubscription
  extends z.infer<typeof businessSubscriptionSchema> {}

export type TCreateBusinessSubscriptionData = z.input<
  typeof createBusinessSubscriptionSchema
>;
export type TActivateBusinessSubscriptionData = z.input<
  typeof activateBusinessSubscriptionSchema
>;
export type TBusinessSubscriptionListQuery = z.infer<
  typeof businessSubscriptionListQuerySchema
>;

export type TCreateBusinessSubscriptionResponse = IMessageResponse & {
  id: string;
};
