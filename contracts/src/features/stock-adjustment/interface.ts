import type { z } from "zod";
import type {
  stockAdjustmentItemSchema,
  stockAdjustmentSchema,
} from "./schema";

export interface IStockAdjustment
  extends z.infer<typeof stockAdjustmentSchema> {}
export interface IStockAdjustmentItem
  extends z.infer<typeof stockAdjustmentItemSchema> {}
