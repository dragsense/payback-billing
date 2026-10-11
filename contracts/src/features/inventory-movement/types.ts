import type { z } from "zod";
import {
  inventoryMovementListQuerySchema,
  stockBalanceListQuerySchema,
} from "./schema";

export type TInventoryMovementListQuery = z.infer<
  typeof inventoryMovementListQuerySchema
>;
export type TStockBalanceListQuery = z.infer<typeof stockBalanceListQuerySchema>;
