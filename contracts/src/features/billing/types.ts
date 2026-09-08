import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  billingBackupListQuerySchema,
  billingBackupSchema,
  billingCollectedQuerySchema,
  billingCollectedSummarySchema,
  billingHistoryListQuerySchema,
  billingHistorySchema,
  billingImportResultSchema,
  billingImportSchema,
  billingListQuerySchema,
  billingOutstandingQuerySchema,
  billingOutstandingSummarySchema,
  billingStatusChangeSchema,
  createBillingBackupSchema,
  invoiceNumberPreviewSchema,
  billingLineItemSchema,
  billingSchema,
  billingTotalsSchema,
  createBillingFormSchema,
  createBillingLineItemSchema,
  createBillingSchema,
  payBillingSchema,
  sendBillingIntegrationSchema,
  updateBillingNotesSchema,
  updateBillingSchema,
} from "./schema.js";

export interface IBilling extends z.infer<typeof billingSchema> {}
export interface IBillingLineItem
  extends z.infer<typeof billingLineItemSchema> {}
export interface IBillingTotals extends z.infer<typeof billingTotalsSchema> {}
export interface IBillingHistory
  extends z.infer<typeof billingHistorySchema> {}

export type TCreateBillingData = z.input<typeof createBillingSchema>;
export type TCreateBillingFormData = z.infer<typeof createBillingFormSchema>;
export type TCreateBillingLineItemData = z.input<
  typeof createBillingLineItemSchema
>;
/**
 * `z.infer` (not `z.input`) — these schemas wrap several fields in
 * `z.preprocess(emptyToNull, …)`, and `z.input` of a preprocessed field
 * degrades to `{}` in this zod version. `z.infer` (the validated/output
 * shape) is also the semantically correct type for a server body read
 * after the ZodValidationPipe has already parsed it.
 */
export type TUpdateBillingData = z.infer<typeof updateBillingSchema>;
export type TPayBillingData = z.infer<typeof payBillingSchema>;
export type TUpdateBillingNotesData = z.infer<typeof updateBillingNotesSchema>;
export type TBillingListQuery = z.infer<typeof billingListQuerySchema>;
export type TBillingHistoryListQuery = z.infer<
  typeof billingHistoryListQuerySchema
>;

export type TBillingStatusChangeData = z.infer<
  typeof billingStatusChangeSchema
>;
export type TBillingOutstandingQuery = z.infer<
  typeof billingOutstandingQuerySchema
>;
export type TBillingCollectedQuery = z.infer<
  typeof billingCollectedQuerySchema
>;
export type TSendBillingIntegrationData = z.infer<
  typeof sendBillingIntegrationSchema
>;
export type TBillingImportData = z.infer<typeof billingImportSchema>;
export type TBillingBackupListQuery = z.infer<
  typeof billingBackupListQuerySchema
>;
export type TCreateBillingBackupData = z.infer<
  typeof createBillingBackupSchema
>;

export interface IInvoiceNumberPreview
  extends z.infer<typeof invoiceNumberPreviewSchema> {}
export interface IBillingOutstandingSummary
  extends z.infer<typeof billingOutstandingSummarySchema> {}
export interface IBillingCollectedSummary
  extends z.infer<typeof billingCollectedSummarySchema> {}
export interface IBillingImportResult
  extends z.infer<typeof billingImportResultSchema> {}
export interface IBillingBackup extends z.infer<typeof billingBackupSchema> {}

export type TCreateBillingResponse = IMessageResponse & {
  id: string;
};
