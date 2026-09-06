import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  clientSubscriptionPlanListQuerySchema,
  clientSubscriptionPlanSchema,
  createClientSubscriptionPlanSchema,
  updateClientSubscriptionPlanSchema,
} from "./schema.js";

export interface IClientSubscriptionPlan
  extends z.infer<typeof clientSubscriptionPlanSchema> {}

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
