import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  createSupplierProductSchema,
  createSupplierSchema,
  supplierListQuerySchema,
  supplierProductListQuerySchema,
  updateSupplierProductSchema,
  updateSupplierSchema,
} from "./schema";

export type TCreateSupplierData = z.infer<typeof createSupplierSchema>;
export type TUpdateSupplierData = z.infer<typeof updateSupplierSchema>;
export type TSupplierListQuery = z.infer<typeof supplierListQuerySchema>;
export type TCreateSupplierProductData = z.infer<
  typeof createSupplierProductSchema
>;
export type TUpdateSupplierProductData = z.infer<
  typeof updateSupplierProductSchema
>;
export type TSupplierProductListQuery = z.infer<
  typeof supplierProductListQuerySchema
>;

export type TCreateSupplierResponse = IMessageResponse & {
  id: string;
};
