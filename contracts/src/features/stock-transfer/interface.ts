import type { z } from "zod";
import type { stockTransferItemSchema, stockTransferSchema } from "./schema";

export interface IStockTransfer extends z.infer<typeof stockTransferSchema> {}
export interface IStockTransferItem
  extends z.infer<typeof stockTransferItemSchema> {}
