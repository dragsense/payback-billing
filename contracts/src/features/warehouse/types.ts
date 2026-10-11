import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  createWarehouseLocationSchema,
  createWarehouseSchema,
  updateWarehouseLocationSchema,
  updateWarehouseSchema,
  warehouseListQuerySchema,
} from "./schema";

export type TCreateWarehouseData = z.infer<typeof createWarehouseSchema>;
export type TUpdateWarehouseData = z.infer<typeof updateWarehouseSchema>;
export type TWarehouseListQuery = z.infer<typeof warehouseListQuerySchema>;
export type TCreateWarehouseLocationData = z.infer<
  typeof createWarehouseLocationSchema
>;
export type TUpdateWarehouseLocationData = z.infer<
  typeof updateWarehouseLocationSchema
>;

export type TCreateWarehouseResponse = IMessageResponse & {
  id: string;
};
