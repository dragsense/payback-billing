import type { z } from "zod";
import type { openingStockItemSchema, openingStockSchema } from "./schema";

export interface IOpeningStock extends z.infer<typeof openingStockSchema> {}
export interface IOpeningStockItem
  extends z.infer<typeof openingStockItemSchema> {}
