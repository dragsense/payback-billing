import type { z } from "zod";
import type {
  productSerialListQuerySchema,
  updateProductSerialSchema,
} from "./schema";

export type TProductSerialListQuery = z.infer<
  typeof productSerialListQuerySchema
>;
export type TUpdateProductSerialData = z.infer<typeof updateProductSerialSchema>;
