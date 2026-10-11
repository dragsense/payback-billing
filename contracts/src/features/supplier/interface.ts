import type { z } from "zod";
import type { supplierProductSchema, supplierSchema } from "./schema";

export interface ISupplier extends z.infer<typeof supplierSchema> {}
export interface ISupplierProduct extends z.infer<typeof supplierProductSchema> {}
