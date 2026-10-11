import type { z } from "zod";
import type { warehouseLocationSchema, warehouseSchema } from "./schema";

export interface IWarehouse extends z.infer<typeof warehouseSchema> {}
export interface IWarehouseLocation
  extends z.infer<typeof warehouseLocationSchema> {}
