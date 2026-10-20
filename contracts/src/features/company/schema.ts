import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema";
import { field } from "../../lib/field-meta";
import { ownerRefSchema, userSchema } from "../user/schema";
import { EIntegrationType } from "../integration/enum";
import { ECompanyType } from "./enum";

/**
 * Optional. A cleared field arrives as "" from the form, so that maps to null
 * rather than failing the format check — the column is nullable and plenty of
 * companies have no NTN.
 */
const ntnSchema = z
  .string()
  .trim()
  .max(50)
  .refine(
    (value) => value === "" || /^([A-Z0-9]{7}|\d{13})$/.test(value),
    "CNIC must be 13 digits, NTN must be 7 alphanumeric (no dashes)",
  )
  .transform((value) => (value === "" ? null : value));

/** Same treatment: optional, and "" means "not set". */
const strnSchema = z
  .string()
  .trim()
  .max(50)
  .transform((value) => (value === "" ? null : value));

/** Same treatment, with the email format checked when one is given. */
const companyEmailSchema = z
  .string()
  .trim()
  .max(255)
  .refine(
    (value) => value === "" || z.string().email().safeParse(value).success,
    "Enter a valid email",
  )
  .transform((value) => (value === "" ? null : value));

/**
 * A company: the tax identity printed on an invoice, owned by a user.
 *
 * One **user** may own several companies. A **client** and a **business** each
 * have exactly one, enforced by unique keys on the rows that point here
 * (`clients.companyId`, `business_company.businessId`/`companyId`). An
 * **integration** has its own, because a business can register separately with
 * FBR and PRA.
 *
 * `type` decides which side of an invoice it stands on. Everything that gets
 * billed is a `BUYER` — a client company (billed by its business) and a business
 * company (billed by us) — and only those appear in the billing recipient picker
 * or resolve during an Excel import. `SELLER` is only an integration company,
 * the identity a business files under.
 *
 * NTN uniqueness is checked through the referencing row, never on this table:
 * unique per tenant among client companies, unique globally among business
 * companies (whose `tenantId` is null), and unconstrained for integrations.
 */
export const companySchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  type: z.nativeEnum(ECompanyType),
  /**
   * The tax authority this company is the taxpayer with. An invoice raised
   * against a buyer is submitted to this authority and no other.
   */
  integrationType: z.nativeEnum(EIntegrationType).nullable().optional(),
  ntn: z.string().max(50).nullable(),
  /** Sales Tax Registration Number. */
  strn: z.string().max(50).nullable().optional(),
  companyName: z.string().max(255).nullable(),
  companyAddress: z.string().nullable(),
  companyPhoneNumber: z.string().max(20).nullable(),
  /** The company's own email, printed on invoices. */
  companyEmail: z.string().max(255).nullable().optional(),
  companyProvince: z.string().nullable(),
  companyCountry: z.string().nullable(),
  companyLogoId: z.string().uuid().nullable(),
  /** The saved logo, when loaded with the company. */
  companyLogo: z.object({ id: z.string().uuid(), url: z.string() }).nullish(),
  isRegistered: z.boolean(),
  bankNotes: z.string().nullable(),
  tenantId: z.string().uuid().nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  user: userSchema.nullish(),
});

/**
 * The company field bag, nested on business, client and integration create.
 * No links and no `type` — the parent decides both.
 */
export const companyFieldsSchema = z.object({
  companyName: field(z.string().min(1).max(255).optional(), {
    type: "text",
    label: "Company name",
    order: 1,
  }),
  ntn: field(ntnSchema.nullable().optional().default(null), {
    type: "text",
    label: "NTN / CNIC",
    order: 2,
  }),
  strn: field(strnSchema.nullable().optional().default(null), {
    type: "text",
    label: "STRN",
    order: 2.5,
  }),
  companyAddress: field(
    z.string().max(5000).nullable().optional().default(null),
    { type: "text", label: "Address", order: 3 },
  ),
  companyPhoneNumber: field(
    z.string().max(20).nullable().optional().default(null),
    { type: "text", label: "Phone", order: 4 },
  ),
  companyEmail: field(companyEmailSchema.nullable().optional().default(null), {
    type: "email",
    label: "Email",
    order: 4.5,
  }),
  companyProvince: field(
    z.string().max(255).nullable().optional().default(null),
    { type: "text", label: "Province", order: 5 },
  ),
  companyCountry: field(
    z.string().max(255).nullable().optional().default(null),
    { type: "text", label: "Country", order: 6 },
  ),
  bankNotes: field(z.string().max(5000).nullable().optional().default(null), {
    type: "textarea",
    label: "Bank notes",
    order: 7,
  }),
  /**
   * Which tax authority this taxpayer is registered with. Left blank, invoices
   * raised against them are never filed — so it is the field that turns
   * automatic submission on for a buyer.
   */
  integrationType: field(
    /**
     * A trailing `transform`, not `preprocess`: preprocess widens the *input*
     * type to `unknown`, which then leaks into every caller that builds a
     * company. The cleared select arrives as "" and maps to null.
     */
    z
      .union([z.nativeEnum(EIntegrationType), z.literal(""), z.null()])
      .optional()
      .default(null)
      .transform((value) => (value === "" || value === undefined ? null : value)),
    {
      type: "select",
      label: "Tax authority",
      order: 6.5,
      options: Object.values(EIntegrationType).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  isRegistered: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Registered",
    order: 8,
  }),
  companyLogoId: field(z.string().uuid().nullable().optional().default(null), {
    type: "hidden",
    order: 99,
  }),
});

/**
 * POST /companies — a standalone company for an owner who is either picked from
 * the dropdown or created here. `type` defaults to `BUYER`, which is what the
 * billing form creates inline.
 */
export const createCompanySchema = companyFieldsSchema.extend({
  type: field(
    z.nativeEnum(ECompanyType).optional().default(ECompanyType.BUYER),
    { type: "hidden", order: 0 },
  ),
  owner: ownerRefSchema,
});

export const updateCompanySchema = companyFieldsSchema.extend({
  removeCompanyLogo: field(z.boolean().optional(), {
    type: "hidden",
    order: 100,
  }),
});

/**
 * Company list filters. `type` is what the billing picker narrows on, so it
 * only ever offers buyers.
 */
export const companyListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Company name, NTN, owner name or email",
    order: 1,
  }),
  type: field(z.nativeEnum(ECompanyType).optional(), {
    type: "select",
    label: "Side",
    filter: "eq",
    order: 2,
    options: Object.values(ECompanyType).map((value) => ({
      label: value,
      value,
    })),
  }),
  userId: field(z.string().uuid().optional(), {
    type: "hidden",
    label: "Owner",
    filter: "eq",
    order: 3,
  }),
  createdAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Added",
    filter: "between",
    order: 4,
  }),
});

/**
 * Flat company fields for SchemaForm / SchemaSteps (empty strings allowed).
 * Map to `companyFieldsSchema` on submit.
 */
export const companyFormSchema = z.object({
  companyName: field(z.string().max(255).optional().default(""), {
    type: "text",
    label: "Company name",
    order: 1,
  }),
  ntn: field(z.string().max(50).optional().default(""), {
      type: "text",
      label: "NTN / CNIC",
      order: 2,
    },
  ),
  strn: field(z.string().max(50).optional().default(""), {
      type: "text",
      label: "STRN",
      order: 2.5,
    },
  ),
  companyAddress: field(z.string().max(5000).optional().default(""), {
    type: "text",
    label: "Address",
    order: 3,
  }),
  companyPhoneNumber: field(z.string().max(20).optional().default(""), {
    type: "text",
    label: "Phone",
    order: 4,
  }),
  companyEmail: field(z.string().max(255).optional().default(""), {
    type: "email",
    label: "Email",
    order: 4.5,
  }),
  companyProvince: field(z.string().max(255).optional().default(""), {
    type: "text",
    label: "Province",
    order: 5,
  }),
  companyCountry: field(z.string().max(255).optional().default(""), {
    type: "text",
    label: "Country",
    order: 6,
  }),
  bankNotes: field(z.string().max(5000).optional().default(""), {
    type: "textarea",
    label: "Bank notes",
    order: 7,
  }),
  /**
   * Which tax authority this taxpayer is registered with. Left blank, invoices
   * raised against them are never filed — so it is the field that turns
   * automatic submission on for a buyer.
   */
  integrationType: field(
    z.preprocess(
      (v) => (v === "" || v === undefined ? null : v),
      z.nativeEnum(EIntegrationType).nullable().optional().default(null),
    ),
    {
      type: "select",
      label: "Tax authority",
      order: 6.5,
      options: Object.values(EIntegrationType).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  isRegistered: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Registered",
    order: 8,
  }),
});
