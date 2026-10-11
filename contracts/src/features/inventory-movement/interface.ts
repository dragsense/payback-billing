import type { z } from "zod";
import type {
  batchSchema,
  inventoryMovementSchema,
  stockBalanceSchema,
} from "./schema";

export interface IBatch extends z.infer<typeof batchSchema> {}
export interface IInventoryMovement
  extends z.infer<typeof inventoryMovementSchema> {}
export interface IStockBalance extends z.infer<typeof stockBalanceSchema> {}
