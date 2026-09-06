import type { z } from "zod";
import {
  inventoryMovementListQuerySchema,
  inventoryMovementSchema,
} from "./schema.js";

export interface IInventoryMovement
  extends z.infer<typeof inventoryMovementSchema> {}

export type TInventoryMovementListQuery = z.infer<
  typeof inventoryMovementListQuerySchema
>;
