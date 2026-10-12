import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  allocateClientReceiptSchema,
  cancelClientReceiptSchema,
  clientReceiptAllocationInputSchema,
  clientReceiptListQuerySchema,
  createClientReceiptSchema,
  updateClientReceiptSchema,
} from "./schema";

export type TCreateClientReceiptData = z.infer<typeof createClientReceiptSchema>;
export type TUpdateClientReceiptData = z.infer<typeof updateClientReceiptSchema>;
export type TClientReceiptAllocationInput = z.infer<
  typeof clientReceiptAllocationInputSchema
>;
export type TAllocateClientReceiptData = z.infer<
  typeof allocateClientReceiptSchema
>;
export type TCancelClientReceiptData = z.infer<typeof cancelClientReceiptSchema>;
export type TClientReceiptListQuery = z.infer<
  typeof clientReceiptListQuerySchema
>;

export type TCreateClientReceiptResponse = IMessageResponse & {
  id: string;
};
