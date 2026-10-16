import type { z } from "zod";
import type { invoiceSettingsSchema, salesSettingsSchema } from "./schema";

export interface ISalesSettings extends z.infer<typeof salesSettingsSchema> {}

export interface IInvoiceSettings extends z.infer<typeof invoiceSettingsSchema> {}
