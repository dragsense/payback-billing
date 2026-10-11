import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  cancelPurchaseSchema,
  createPurchaseItemSchema,
  createPurchaseSchema,
  inputTaxRecordListQuerySchema,
  purchaseListQuerySchema,
  updateInputTaxRecordSchema,
  updatePurchaseSchema,
} from "./schema";

export type TCreatePurchaseData = z.infer<typeof createPurchaseSchema>;
export type TUpdatePurchaseData = z.infer<typeof updatePurchaseSchema>;
export type TCreatePurchaseItemData = z.infer<typeof createPurchaseItemSchema>;
export type TCancelPurchaseData = z.infer<typeof cancelPurchaseSchema>;
export type TPurchaseListQuery = z.infer<typeof purchaseListQuerySchema>;
export type TInputTaxRecordListQuery = z.infer<
  typeof inputTaxRecordListQuerySchema
>;
export type TUpdateInputTaxRecordData = z.infer<
  typeof updateInputTaxRecordSchema
>;

export type TCreatePurchaseResponse = IMessageResponse & {
  id: string;
};

/**
 * Posting goes through even when the invoice disagrees with what was
 * received — the differences come back for someone to look at.
 */
export type TPostPurchaseResponse = IMessageResponse & {
  warnings?: string[];
};
