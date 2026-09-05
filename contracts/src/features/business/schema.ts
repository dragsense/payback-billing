import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
import {
  createCompanyInformationSchema,
  updateCompanyInformationSchema,
} from "../company-information/schema.js";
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
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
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

export const createBusinessOwnerUserSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
});

/** Business row fields only (no nested user / company). */
export const createBusinessSchema = z.object({
  name: z.string().min(1).max(255),
  subdomain: subdomainSchema,
  includeFeatures: featureListSchema.optional().default([]),
  excludeFeatures: featureListSchema.optional().default([]),
});

/** Persist payload for `businesses` row (owner + tenant already resolved). */
export const createBusinessRecordSchema = createBusinessSchema.extend({
  userId: z.string().uuid(),
  tenantId: z.string().uuid(),
});

/** POST /businesses — business fields + owner user (+ optional company). */
export const createBusinessWithUserSchema = createBusinessSchema.extend({
  user: createBusinessOwnerUserSchema,
  companyInformation: createCompanyInformationSchema.optional(),
});

/** Business row fields only (PATCH entity). */
export const updateBusinessFieldsSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  subdomain: subdomainSchema.nullable().optional(),
  includeFeatures: featureListSchema.optional(),
  excludeFeatures: featureListSchema.optional(),
});

/** PATCH /businesses/:id — same form as create (owner + optional company). */
export const updateBusinessSchema = updateBusinessFieldsSchema.extend({
  user: createBusinessOwnerUserSchema.partial().optional(),
  companyInformation: updateCompanyInformationSchema.optional(),
});

export const businessListQuerySchema = listQuerySchema;
