import type { z } from "zod";
import type { productSchema, productUnitSchema } from "./schema";

export interface IProduct extends z.infer<typeof productSchema> {}
export interface IProductUnit extends z.infer<typeof productUnitSchema> {}
