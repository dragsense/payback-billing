import type { z } from "zod";
import type {
  billingTaxFilingSchema,
  businessIntegrationSchema,
} from "./schema";

export interface IBusinessIntegration
  extends z.infer<typeof businessIntegrationSchema> {}

export interface IBillingTaxFiling
  extends z.infer<typeof billingTaxFilingSchema> {}
