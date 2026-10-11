import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  allocateSupplierPaymentSchema,
  cancelSupplierPaymentSchema,
  createSupplierPaymentSchema,
  supplierPaymentAllocationInputSchema,
  supplierPaymentListQuerySchema,
  updateSupplierPaymentSchema,
} from "./schema";

export type TCreateSupplierPaymentData = z.infer<
  typeof createSupplierPaymentSchema
>;
export type TUpdateSupplierPaymentData = z.infer<
  typeof updateSupplierPaymentSchema
>;
export type TSupplierPaymentAllocationInput = z.infer<
  typeof supplierPaymentAllocationInputSchema
>;
export type TAllocateSupplierPaymentData = z.infer<
  typeof allocateSupplierPaymentSchema
>;
export type TCancelSupplierPaymentData = z.infer<
  typeof cancelSupplierPaymentSchema
>;
export type TSupplierPaymentListQuery = z.infer<
  typeof supplierPaymentListQuerySchema
>;

export type TCreateSupplierPaymentResponse = IMessageResponse & {
  id: string;
};
