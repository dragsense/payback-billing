import type { z } from "zod";
import type {
  updateInvoiceSettingsSchema,
  updateSalesSettingsSchema,
} from "./schema";

export type TUpdateSalesSettingsData = z.infer<typeof updateSalesSettingsSchema>;
export type TUpdateInvoiceSettingsData = z.infer<
  typeof updateInvoiceSettingsSchema
>;
