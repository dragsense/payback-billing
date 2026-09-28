import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  billingIntegrationStatusListQuerySchema,
  businessIntegrationListQuerySchema,
  createBusinessIntegrationFormSchema,
  createBusinessIntegrationSchema,
  updateBusinessIntegrationSchema,
} from "./schema.js";

/** Parsed shapes — what a server handler holds once the pipe has run. */
export type TCreateBusinessIntegrationInput = z.output<
  typeof createBusinessIntegrationSchema
>;
export type TUpdateBusinessIntegrationInput = z.output<
  typeof updateBusinessIntegrationSchema
>;

export type TCreateBusinessIntegrationData = z.input<
  typeof createBusinessIntegrationSchema
>;
export type TUpdateBusinessIntegrationData = z.input<
  typeof updateBusinessIntegrationSchema
>;
export type TCreateBusinessIntegrationFormData = z.infer<
  typeof createBusinessIntegrationFormSchema
>;
export type TBusinessIntegrationListQuery = z.infer<
  typeof businessIntegrationListQuerySchema
>;

export type TCreateBusinessIntegrationResponse = IMessageResponse & {
  id: string;
};

export type TBillingIntegrationStatusListQuery = z.infer<
  typeof billingIntegrationStatusListQuerySchema
>;
