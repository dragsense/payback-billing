import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  activateClientSubscriptionSchema,
  clientSubscriptionListQuerySchema,
  createClientSubscriptionSchema,
  upgradeClientSubscriptionSchema,
} from "./schema.js";

export type TCreateClientSubscriptionData = z.infer<
  typeof createClientSubscriptionSchema
>;
export type TActivateClientSubscriptionData = z.infer<
  typeof activateClientSubscriptionSchema
>;
export type TUpgradeClientSubscriptionData = z.infer<
  typeof upgradeClientSubscriptionSchema
>;
export type TClientSubscriptionListQuery = z.infer<
  typeof clientSubscriptionListQuerySchema
>;

export type TCreateClientSubscriptionResponse = IMessageResponse & {
  id: string;
};
