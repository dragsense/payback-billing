import type { z } from "zod";
import type { purchaseItemSchema, purchaseSchema } from "./schema.js";

export interface IPurchase extends z.infer<typeof purchaseSchema> {}
export interface IPurchaseItem extends z.infer<typeof purchaseItemSchema> {}
