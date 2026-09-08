import type { z } from "zod";
import type {
  billingIntegrationStatusSchema,
  businessIntegrationSchema,
} from "./schema.js";

export interface IBusinessIntegration
  extends z.infer<typeof businessIntegrationSchema> {}

export interface IBillingIntegrationStatus
  extends z.infer<typeof billingIntegrationStatusSchema> {}
