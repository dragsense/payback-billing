import { timestampSchema } from "../../common/schema.js";
import { z } from "zod";
import { field } from "../../lib/field-meta.js";
import { EIntegrationType } from "../integration/enum.js";
import { userSchema } from "../user/schema.js";

const ntnSchema = z
  .string()
  .min(1)
  .regex(
    /^([A-Z0-9]{7}|\d{13})$/,
    "CNIC must be 13 digits, NTN must be 7 alphanumeric (no dashes)",
  );

export const companyInformationSchema = z.object({
  id: z.string().uuid(),
  /**
   * `null` is the client's default profile. A non-null value is the profile
   * billed through that integration, and is only allowed when the owning
   * business actually has that integration.
   */
  integrationType: z.nativeEnum(EIntegrationType).nullable(),
  ntn: z.string().max(50).nullable(),
  /** Sales Tax Registration Number. */
  strn: z.string().max(50).nullable().optional(),
  companyName: z.string().max(255).nullable(),
  companyAddress: z.string().nullable(),
  companyPhoneNumber: z.string().max(20).nullable(),
  companyProvince: z.string().nullable(),
  companyCountry: z.string().nullable(),
  companyLogoId: z.string().uuid().nullable(),
  isRegistered: z.boolean(),
  bankNotes: z.string().nullable(),
  userId: z.string().uuid(),
  tenantId: z.string().uuid().nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  user: userSchema.nullish(),
});

/** Nested on business create — mirrors Payback CreateCompanyInformationDto. */
export const createCompanyInformationSchema = z.object({
  ntn: field(ntnSchema.nullable().optional().default(null), {
    type: "text",
    label: "NTN / CNIC",
    order: 2,
  }),
  strn: field(z.string().max(50).nullable().optional().default(null), {
    type: "text",
    label: "STRN",
    order: 2.5,
  }),
  companyName: field(z.string().min(1).max(255).optional(), {
    type: "text",
    label: "Company name",
    order: 1,
  }),
  companyAddress: field(
    z.string().max(5000).nullable().optional().default(null),
    {
      type: "text",
      label: "Address",
      order: 3,
    },
  ),
  companyPhoneNumber: field(
    z.string().max(20).nullable().optional().default(null),
    {
      type: "text",
      label: "Phone",
      order: 4,
    },
  ),
  companyProvince: field(
    z.string().max(255).nullable().optional().default(null),
    {
      type: "text",
      label: "Province",
      order: 5,
    },
  ),
  companyCountry: field(
    z.string().max(255).nullable().optional().default(null),
    {
      type: "text",
      label: "Country",
      order: 6,
    },
  ),
  companyLogoId: field(
    z.string().uuid().nullable().optional().default(null),
    {
      type: "hidden",
      order: 99,
    },
  ),
  isRegistered: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Registered",
    order: 8,
  }),
  bankNotes: field(
    z.string().max(5000).nullable().optional().default(null),
    {
      type: "textarea",
      label: "Bank notes",
      order: 7,
    },
  ),
});

/**
 * One company profile tagged with the integration it belongs to. `null` is
 * the default profile; a value requires the business to have that integration.
 */
export const companyInformationProfileSchema =
  createCompanyInformationSchema.extend({
    integrationType: field(
      z.nativeEnum(EIntegrationType).nullable().optional().default(null),
      { type: "hidden", order: 0 },
    ),
    removeCompanyLogo: field(z.boolean().optional(), {
      type: "hidden",
      order: 100,
    }),
  });

/** The default profile plus at most one profile per integration type. */
export const companyInformationProfilesSchema = z
  .array(companyInformationProfileSchema)
  .max(1 + Object.keys(EIntegrationType).length)
  .superRefine((profiles, ctx) => {
    const seen = new Set<string>();
    for (const [index, profile] of profiles.entries()) {
      const key = profile.integrationType ?? "DEFAULT";
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, "integrationType"],
          message: `Duplicate company profile for ${key}`,
        });
      }
      seen.add(key);
    }
  });

export const updateCompanyInformationSchema =
  createCompanyInformationSchema.extend({
    removeCompanyLogo: field(z.boolean().optional(), {
      type: "hidden",
      order: 100,
    }),
  });

/**
 * Flat company fields for SchemaForm / SchemaSteps (empty strings allowed).
 * Map to createCompanyInformationSchema shape on submit.
 */
export const companyInformationFormSchema = z.object({
  companyName: field(z.string().max(255).optional().default(""), {
    type: "text",
    label: "Company name",
    order: 1,
  }),
  ntn: field(z.string().max(50).optional().default(""), {
    type: "text",
    label: "NTN / CNIC",
    order: 2,
  }),
  strn: field(z.string().max(50).optional().default(""), {
    type: "text",
    label: "STRN",
    order: 2.5,
  }),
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
  isRegistered: field(z.boolean().optional().default(false), {
    type: "switch",
    label: "Registered",
    order: 8,
  }),
});
