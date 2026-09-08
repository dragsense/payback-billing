import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { clientSubscriptionSchema } from "../client-subscription/schema.js";
import {
  companyInformationProfilesSchema,
  createCompanyInformationSchema,
  updateCompanyInformationSchema,
} from "../company-information/schema.js";
import { createUserSchema, updateUserSchema, userSchema } from "../index.js";

export const clientSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  tenantId: z.string().uuid().nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  user: userSchema.nullish(),
  subscription: clientSubscriptionSchema.nullish(),
});


/** POST /clients — portal user + optional company information (Payback). */
export const createClientSchema = z.object({
  user: createUserSchema,
  /** Default profile only — kept for the billing import, which has no UI. */
  companyInformation: createCompanyInformationSchema.optional(),
  /**
   * Default + per-integration profiles. Each non-default entry is rejected
   * unless the client's business has that integration enabled.
   */
  companyProfiles: companyInformationProfilesSchema.optional(),
});

/** PATCH /clients/:id — same form as create, all optional. */
export const updateClientSchema = z.object({
  user: updateUserSchema.optional(),
  companyInformation: updateCompanyInformationSchema.optional(),
  companyProfiles: companyInformationProfilesSchema.optional(),
});


export const clientListQuerySchema = querySchema;
