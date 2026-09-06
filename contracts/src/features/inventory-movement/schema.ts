import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
import { EInventoryMovementType } from "./enum.js";

export const inventoryMovementSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  type: z.nativeEnum(EInventoryMovementType),
  quantity: z.number(),
  referenceType: z.string().nullable(),
  referenceId: z.string().uuid().nullable(),
  notes: z.string().nullable(),
  occurredAt: z.string().datetime(),
  createdAt: z.string().datetime(),
});

export const inventoryMovementListQuerySchema = listQuerySchema.extend({
  productId: z.string().uuid().optional(),
  type: z.nativeEnum(EInventoryMovementType).optional(),
});
