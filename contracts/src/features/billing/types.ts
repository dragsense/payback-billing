import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  billingListQuerySchema,
  billingLineItemSchema,
  billingSchema,
  billingTotalsSchema,
  createBillingLineItemSchema,
  createBillingSchema,
} from "./schema.js";

export interface IBilling extends z.infer<typeof billingSchema> {}
export interface IBillingLineItem
  extends z.infer<typeof billingLineItemSchema> {}
export interface IBillingTotals extends z.infer<typeof billingTotalsSchema> {}

export type TCreateBillingData = z.input<typeof createBillingSchema>;
export type TCreateBillingLineItemData = z.input<
  typeof createBillingLineItemSchema
>;
export type TBillingListQuery = z.infer<typeof billingListQuerySchema>;

export type TCreateBillingResponse = IMessageResponse & {
  id: string;
};
