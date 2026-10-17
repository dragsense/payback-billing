import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema";
import { field } from "../../lib/field-meta";
import { companyFieldsSchema, companySchema } from "../company/schema";
import {
  ownerRefSchema,
  updateUserSchema,
  userSchema,
} from '../user/schema.js';
import { updateBusinessFeaturesSchema } from "../business-feature/schema";
import { domainSchema } from "../../lib/domain";
import { confirmPasswordSchema, twoFactorStatusSchema } from "../auth/schema";
import { EBusinessStatus } from "./enum";

export const businessSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(255),
  /** A bare label under the platform domain, or a full custom domain. */
  domain: z.string().max(253).nullable(),
  tenantId: z.string().uuid().nullable(),
  userId: z.string().uuid().nullable(),
  /** Whether the business may be used at all. */
  status: z.nativeEnum(EBusinessStatus),
  /** The platform's own business. */
  isPlatform: z.boolean().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  user: userSchema.nullish(),
  /**
   * The business's own company — the seller identity on its invoices. Present
   * when the caller asked for it; a list read leaves it out.
   */
  company: companySchema.nullish(),
});

/**
 * Where the business is reached: either a bare label served under the platform
 * domain (`apex` → `apex.paybackbilling.com`) or a full domain it owns.
 *
 * Shape only at this layer. The two rules that need runtime facts — the real
 * platform domain, and whether the active plan includes a custom domain — are
 * applied by `domainSchema(context)` on the server, where both are known.
 */
const businessDomainSchema = domainSchema();

/**
 * POST /businesses — the business row, its owner (an existing user or a new
 * one), the company created for it and its initial feature overrides.
 */
export const createBusinessSchema = z.object({
  name: field(z.string().min(1).max(255), {
    type: "text",
    label: "Business name",
    required: true,
    order: 1,
  }),
  domain: field(businessDomainSchema, {
    type: "text",
    label: "Subdomain or custom domain",
    placeholder: "acme  ·  acme.com",
    required: true,
    order: 2,
  }),
  user: ownerRefSchema,
  /** The business's own company — exactly one, its buyer identity on our invoices. */
  company: companyFieldsSchema,
  /**
   * Initial feature overrides. Create only — afterwards they are edited through
   * `PATCH /business-features/:businessId`, like the company and the owner.
   */
  features: updateBusinessFeaturesSchema.optional(),
});



/** PATCH /businesses/:id — same form as create (owner + optional company). */
/**
 * PATCH /businesses/:id — the business's own columns only.
 *
 * Its owner goes through `PATCH /users/:id` and its company through
 * `PATCH /companies/:id`: each record is edited where it lives, so one form
 * cannot quietly rewrite three tables and the NTN rules stay with companies.
 */
export const updateBusinessSchema = createBusinessSchema
  .partial()
  .omit({ user: true, company: true, features: true })
  /**
   * Strict on purpose: zod would otherwise strip a stray `company` or `user` and
   * answer 200, so a caller that sent one would believe it had been saved. This
   * makes the split fail loudly instead.
   */
  .strict();

/**
 * Business list filters. `search` spans name, domain and the owner's name
 * and email (see `BUSINESS_QUERY.searchable`); the rest narrow by portal
 * setup and when the business was added.
 */
export const businessListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Name, domain, owner name or email",
    order: 1,
  }),
  createdAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Added",
    filter: "between",
    order: 4,
  }),
});

/**
 * What a business must add at its DNS provider to point a domain it owns at the
 * app. The values come from the server environment, not the client, because they
 * differ per deployment and change when the platform moves hosts.
 */
export const customDomainDnsSchema = z.object({
  /** The platform domain businesses get a free label under. */
  platformDomain: z.string(),
  /** `A` record target, when the platform is reached by IP. */
  aRecord: z.string().nullable(),
  /** `CNAME` target, preferred over an A record where the provider allows it. */
  cname: z.string().nullable(),
  /** Nameservers, when the business delegates the whole zone instead. */
  nameservers: z.array(z.string()),
});

/**
 * "Open business" response — a short-lived login link on the business's own
 * host. The SPA opens it in a new tab so the caller's session stays intact.
 */
export const impersonationLinkSchema = z.object({
  redirectUrl: z.string().url(),
});

/**
 * `GET /businesses/:id/admin` — the business's ADMIN account (the owner's
 * paired login on the business's own domain) and its two-factor state,
 * for the platform owner or the business's owner to look after.
 */
export const businessAdminSchema = z.object({
  user: userSchema,
  twoFactor: twoFactorStatusSchema,
});

/**
 * `PATCH /businesses/:id/admin` — no email: the admin shares the owner's
 * email (and password), which is edited on the owner.
 */
export const updateBusinessAdminSchema = updateUserSchema.omit({ email: true });

/**
 * `POST /businesses/:id/admin/reset-password` — the admin's password is the
 * owner's, so it moves both; confirmed with the caller's own password.
 */
export const resetBusinessAdminPasswordSchema = z
  .object({
    currentPassword: confirmPasswordSchema.shape.currentPassword,
    newPassword: field(z.string().min(8), {
      type: "password",
      label: "New password",
      required: true,
      order: 2,
    }),
    confirmPassword: field(z.string().min(8), {
      type: "password",
      label: "Confirm password",
      required: true,
      order: 3,
    }),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
