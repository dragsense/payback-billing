import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import type { EIntegrationSubmissionStatus } from "../integration/enum";
import type {
  billingAdditionalInformationSchema,
  billingInvoiceSettingsSchema,
  billingBackupListQuerySchema,
  billingHistoryListQuerySchema,
  billingImportSchema,
  billingListQuerySchema,
  billingStatusChangeSchema,
  createBillingBackupSchema,
  createBillingFormSchema,
  createBillingLineItemSchema,
  createBillingSchema,
  duplicateBillingSchema,
  applyBillingCreditSchema,
  sendBillingEmailSchema,
  sendBillingIntegrationSchema,
  taxFilingRateSchema,
  updateBillingDocumentsSchema,
  updateBillingNotesSchema,
  updateBillingSchema,
  updateBillingLineItemsSchema,
} from "./schema";

export type TCreateBillingData = z.input<typeof createBillingSchema>;
export type TBillingAdditionalInformation = z.infer<
  typeof billingAdditionalInformationSchema
>;
export type TBillingInvoiceSettings = z.infer<
  typeof billingInvoiceSettingsSchema
>;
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
export type TUpdateBillingLineItemsData = z.infer<typeof updateBillingLineItemsSchema>;
export type TDuplicateBillingData = z.infer<typeof duplicateBillingSchema>;
export type TApplyBillingCreditData = z.infer<typeof applyBillingCreditSchema>;
export type TUpdateBillingNotesData = z.infer<typeof updateBillingNotesSchema>;
export type TUpdateBillingDocumentsData = z.infer<
  typeof updateBillingDocumentsSchema
>;
export type TBillingListQuery = z.infer<typeof billingListQuerySchema>;
export type TBillingHistoryListQuery = z.infer<
  typeof billingHistoryListQuerySchema
>;

export type TBillingStatusChangeData = z.infer<
  typeof billingStatusChangeSchema
>;
export type TSendBillingEmailData = z.infer<typeof sendBillingEmailSchema>;
export type TTaxFilingRate = z.infer<typeof taxFilingRateSchema>;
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

export type TCreateBillingResponse = IMessageResponse & {
  id: string;
  /**
   * Things the invoice went through despite — today, lines that sold more
   * than was in stock under the "warn" policy. Absent when there are none.
   */
  warnings?: string[];
};

export type TSendBillingIntegrationResponse = IMessageResponse & {
  /** The filing's status after the send — unchanged by a verify. */
  status: EIntegrationSubmissionStatus | null;
  /** Whether the authority accepted the invoice on its check. */
  verified: boolean;
};
