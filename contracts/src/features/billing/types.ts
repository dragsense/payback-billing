import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  billingListQuerySchema,
  billingSchema,
  createBillingSchema,
} from "./schema.js";

export interface IBilling extends z.infer<typeof billingSchema> {}

export type TCreateBillingData = z.input<typeof createBillingSchema>;
export type TBillingListQuery = z.infer<typeof billingListQuerySchema>;

export type TCreateBillingResponse = IMessageResponse & {
  id: string;
};
