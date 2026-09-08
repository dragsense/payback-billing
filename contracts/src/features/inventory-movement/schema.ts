import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { EInventoryMovementType } from "./enum.js";

export const inventoryMovementSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  type: z.nativeEnum(EInventoryMovementType),
  quantity: z.number(),
  referenceType: z.string().nullable(),
  referenceId: z.string().uuid().nullable(),
  notes: z.string().nullable(),
  occurredAt: timestampSchema,
  createdAt: timestampSchema,
});

export const inventoryMovementListQuerySchema = querySchema.extend({
  productId: z.string().uuid().optional(),
  type: z.nativeEnum(EInventoryMovementType).optional(),
});
