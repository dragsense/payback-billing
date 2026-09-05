import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  billingIntegrationStatusListQuerySchema,
  billingIntegrationStatusSchema,
  businessIntegrationListQuerySchema,
  businessIntegrationSchema,
  createBusinessIntegrationSchema,
  updateBusinessIntegrationSchema,
} from "./schema.js";

export interface IBusinessIntegration
  extends z.infer<typeof businessIntegrationSchema> {}

export type TCreateBusinessIntegrationData = z.input<
  typeof createBusinessIntegrationSchema
>;
export type TUpdateBusinessIntegrationData = z.input<
  typeof updateBusinessIntegrationSchema
>;
export type TBusinessIntegrationListQuery = z.infer<
  typeof businessIntegrationListQuerySchema
>;

export type TCreateBusinessIntegrationResponse = IMessageResponse & {
  id: string;
};

export interface IBillingIntegrationStatus
  extends z.infer<typeof billingIntegrationStatusSchema> {}

export type TBillingIntegrationStatusListQuery = z.infer<
  typeof billingIntegrationStatusListQuerySchema
>;
