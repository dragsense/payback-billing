import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  activateBusinessSubscriptionSchema,
  businessSubscriptionHistoryListQuerySchema,
} from "./schema";

export type TActivateBusinessSubscriptionData = z.infer<
  typeof activateBusinessSubscriptionSchema
>;

export type TActivateBusinessSubscriptionResponse = IMessageResponse & {
  id: string;
};

export type TBusinessSubscriptionHistoryListQuery = z.infer<
  typeof businessSubscriptionHistoryListQuerySchema
>;
