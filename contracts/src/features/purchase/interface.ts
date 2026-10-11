import type { z } from "zod";
import type {
  inputTaxRecordSchema,
  purchaseItemSchema,
  purchaseSchema,
} from "./schema";

export interface IPurchase extends z.infer<typeof purchaseSchema> {}
export interface IPurchaseItem extends z.infer<typeof purchaseItemSchema> {}
export interface IInputTaxRecord extends z.infer<typeof inputTaxRecordSchema> {}
