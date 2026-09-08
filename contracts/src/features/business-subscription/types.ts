import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  activateBusinessSubscriptionSchema,
  businessSubscriptionListQuerySchema,
  createBusinessSubscriptionSchema,
  upgradeBusinessSubscriptionSchema,
} from "./schema.js";

export type TCreateBusinessSubscriptionData = z.infer<
  typeof createBusinessSubscriptionSchema
>;
export type TActivateBusinessSubscriptionData = z.infer<
  typeof activateBusinessSubscriptionSchema
>;
export type TUpgradeBusinessSubscriptionData = z.infer<
  typeof upgradeBusinessSubscriptionSchema
>;
export type TBusinessSubscriptionListQuery = z.infer<
  typeof businessSubscriptionListQuerySchema
>;

export type TCreateBusinessSubscriptionResponse = IMessageResponse & {
  id: string;
};
