import type { z } from "zod";
import type {
  invoiceNumberingSchema,
  invoiceSettingsSchema,
  salesSettingsSchema,
} from "./schema";

export interface ISalesSettings extends z.infer<typeof salesSettingsSchema> {}

export interface IInvoiceSettings extends z.infer<typeof invoiceSettingsSchema> {}

export interface IInvoiceNumbering extends z.infer<typeof invoiceNumberingSchema> {}
