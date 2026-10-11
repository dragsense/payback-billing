import type { z } from "zod";
import type { stockCountItemSchema, stockCountSchema } from "./schema";

export interface IStockCount extends z.infer<typeof stockCountSchema> {}
export interface IStockCountItem extends z.infer<typeof stockCountItemSchema> {}
