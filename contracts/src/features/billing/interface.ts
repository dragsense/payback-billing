import type { z } from "zod";
import type {
  billingBackupSchema,
  billingCollectedSummarySchema,
  billingHistorySchema,
  billingImportResultSchema,
  billingIntegrationOptionSchema,
  billingLineItemSchema,
  billingReturnableLineSchema,
  billingOutstandingSummarySchema,
  billingSchema,
  billingTotalsSchema,
  invoiceNumberPreviewSchema,
} from "./schema";

export interface IBilling extends z.infer<typeof billingSchema> {}
export interface IBillingReturnableLine
  extends z.infer<typeof billingReturnableLineSchema> {}
export interface IBillingLineItem
  extends z.infer<typeof billingLineItemSchema> {}
export interface IBillingTotals extends z.infer<typeof billingTotalsSchema> {}
export interface IBillingHistory
  extends z.infer<typeof billingHistorySchema> {}
export interface IInvoiceNumberPreview
  extends z.infer<typeof invoiceNumberPreviewSchema> {}
export interface IBillingOutstandingSummary
  extends z.infer<typeof billingOutstandingSummarySchema> {}
export interface IBillingCollectedSummary
  extends z.infer<typeof billingCollectedSummarySchema> {}
export interface IBillingImportResult
  extends z.infer<typeof billingImportResultSchema> {}
export interface IBillingBackup extends z.infer<typeof billingBackupSchema> {}
export interface IBillingIntegrationOption
  extends z.infer<typeof billingIntegrationOptionSchema> {}
