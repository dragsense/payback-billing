import type { z } from "zod";
import { inventoryMovementListQuerySchema } from "./schema.js";

export type TInventoryMovementListQuery = z.infer<
  typeof inventoryMovementListQuerySchema
>;
