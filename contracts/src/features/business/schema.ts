import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import {
  createCompanyInformationSchema,
  updateCompanyInformationSchema,
} from "../company-information/schema.js";
import {
  createUserSchema,
  updateUserSchema,
  userSchema,
} from '../user/schema.js';
import { ESubscriptionFeatures } from "../subscription/enum.js";

const featureListSchema = z.array(z.nativeEnum(ESubscriptionFeatures));

export const businessSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(255),
  subdomain: z.string().max(255).nullable(),
  tenantId: z.string().uuid().nullable(),
  userId: z.string().uuid().nullable(),
  includeFeatures: featureListSchema,
  excludeFeatures: featureListSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  user: userSchema.nullish(),
});

const subdomainSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(
    /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/,
    "Subdomain must be lowercase letters, numbers, and hyphens",
  )
  .refine(
    (v) => !["dev", "staging", "testing", "inbox", "server", "app"].includes(v),
    "Subdomain is reserved",
  );

/** POST /businesses — business row plus its owner and company, one level deep. */
export const createBusinessSchema = z.object({
  name: field(z.string().min(1).max(255), {
    type: "text",
    label: "Business name",
    required: true,
    order: 1,
  }),
  subdomain: field(subdomainSchema, {
    type: "text",
    label: "Subdomain",
    required: true,
    order: 2,
  }),
  includeFeatures: field(featureListSchema.optional().default([]), {
    type: "hidden",
    label: "Include features",
    order: 3,
  }),
  excludeFeatures: field(featureListSchema.optional().default([]), {
    type: "hidden",
    label: "Exclude features",
    order: 4,
  }),
  user: createUserSchema,
  companyInformation: createCompanyInformationSchema,
});



/** PATCH /businesses/:id — same form as create (owner + optional company). */
export const updateBusinessSchema = createBusinessSchema.partial().extend({
  user: updateUserSchema.optional(),
  companyInformation: updateCompanyInformationSchema.optional(),
});

export const businessListQuerySchema = querySchema;
