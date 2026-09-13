import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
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


/**
 * Client list filters — `search` spans the portal user's name and email, plus
 * the company name; `isActive` is that user's login state.
 */
export const clientListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Name, email or company",
    order: 1,
  }),
  isActive: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "Active only",
    filter: "bool",
    filterColumn: "user.isActive",
    order: 2,
  }),
  createdAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Added",
    filter: "between",
    order: 3,
  }),
});
