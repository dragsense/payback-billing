import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  businessListQuerySchema,
  businessSchema,
  createBusinessOwnerUserSchema,
  createBusinessRecordSchema,
  createBusinessSchema,
  createBusinessWithUserSchema,
  updateBusinessFieldsSchema,
  updateBusinessSchema,
} from "./schema.js";

export interface IBusiness extends z.infer<typeof businessSchema> {}

/** Business fields from the API (no user / company). */
export type TCreateBusinessData = z.input<typeof createBusinessSchema>;
/** Internal row write: business fields + userId + tenantId. */
export type TCreateBusinessRecordData = z.infer<
  typeof createBusinessRecordSchema
>;
/** API POST /businesses body. */
export type TCreateBusinessWithUserData = z.input<
  typeof createBusinessWithUserSchema
>;
/** Business row PATCH fields only. */
export type TUpdateBusinessFieldsData = z.input<
  typeof updateBusinessFieldsSchema
>;
/** API PATCH /businesses/:id body (optional user + company). */
export type TUpdateBusinessData = z.input<typeof updateBusinessSchema>;
export type TBusinessListQuery = z.infer<typeof businessListQuerySchema>;

export type TCreateBusinessOwnerUserData = z.input<
  typeof createBusinessOwnerUserSchema
>;

export type TBusinessCredentials = {
  email: string;
  password: string;
};

/** Create only — message + one-time owner credentials. */
export type TCreateBusinessResponse = IMessageResponse & {
  credentials: TBusinessCredentials;
};
