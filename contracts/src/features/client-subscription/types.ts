import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  activateClientSubscriptionSchema,
  clientSubscriptionListQuerySchema,
  clientSubscriptionSchema,
  createClientSubscriptionSchema,
  upgradeClientSubscriptionSchema,
} from "./schema.js";

export interface IClientSubscription
  extends z.infer<typeof clientSubscriptionSchema> {}

export type TCreateClientSubscriptionData = z.input<
  typeof createClientSubscriptionSchema
>;
export type TActivateClientSubscriptionData = z.input<
  typeof activateClientSubscriptionSchema
>;
export type TUpgradeClientSubscriptionData = z.input<
  typeof upgradeClientSubscriptionSchema
>;
export type TClientSubscriptionListQuery = z.infer<
  typeof clientSubscriptionListQuerySchema
>;

export type TCreateClientSubscriptionResponse = IMessageResponse & {
  id: string;
};
