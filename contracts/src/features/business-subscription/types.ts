import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  activateBusinessSubscriptionSchema,
  businessSubscriptionHistoryListQuerySchema,
} from "./schema.js";

export type TActivateBusinessSubscriptionData = z.infer<
  typeof activateBusinessSubscriptionSchema
>;

export type TActivateBusinessSubscriptionResponse = IMessageResponse & {
  id: string;
};

export type TBusinessSubscriptionHistoryListQuery = z.infer<
  typeof businessSubscriptionHistoryListQuerySchema
>;
