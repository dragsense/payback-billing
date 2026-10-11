import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  clientSubscriptionPlanListQuerySchema,
  createClientSubscriptionPlanSchema,
  updateClientSubscriptionPlanSchema,
} from "./schema";

export type TCreateClientSubscriptionPlanData = z.input<
  typeof createClientSubscriptionPlanSchema
>;
export type TUpdateClientSubscriptionPlanData = z.input<
  typeof updateClientSubscriptionPlanSchema
>;
export type TClientSubscriptionPlanListQuery = z.infer<
  typeof clientSubscriptionPlanListQuerySchema
>;

export type TCreateClientSubscriptionPlanResponse = IMessageResponse & {
  id: string;
};
