import type { z } from "zod";
import type { inventoryMovementSchema } from "./schema.js";

export interface IInventoryMovement
  extends z.infer<typeof inventoryMovementSchema> {}
