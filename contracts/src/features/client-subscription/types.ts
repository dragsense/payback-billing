import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  activateClientSubscriptionSchema,
  clientSubscriptionHistoryListQuerySchema,
  clientSubscriptionListQuerySchema,
} from "./schema.js";

export type TActivateClientSubscriptionData = z.infer<
  typeof activateClientSubscriptionSchema
>;

export type TActivateClientSubscriptionResponse = IMessageResponse & {
  id: string;
};

export type TClientSubscriptionListQuery = z.infer<
  typeof clientSubscriptionListQuerySchema
>;

export type TClientSubscriptionHistoryListQuery = z.infer<
  typeof clientSubscriptionHistoryListQuerySchema
>;
