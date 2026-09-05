import { z } from "zod";

const ntnSchema = z
  .string()
  .min(1)
  .regex(
    /^([A-Z0-9]{7}|\d{13})$/,
    "CNIC must be 13 digits, NTN must be 7 alphanumeric (no dashes)",
  );

export const companyInformationSchema = z.object({
  id: z.string().uuid(),
  ntn: z.string().max(50).nullable(),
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
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

/** Nested on business create — mirrors Payback CreateCompanyInformationDto. */
export const createCompanyInformationSchema = z.object({
  ntn: ntnSchema.nullable().optional().default(null),
  companyName: z.string().min(1).max(255).optional(),
  companyAddress: z.string().max(5000).nullable().optional().default(null),
  companyPhoneNumber: z.string().max(20).nullable().optional().default(null),
  companyProvince: z.string().max(255).nullable().optional().default(null),
  companyCountry: z.string().max(255).nullable().optional().default(null),
  companyLogoId: z.string().uuid().nullable().optional().default(null),
  isRegistered: z.boolean().optional().default(false),
  bankNotes: z.string().max(5000).nullable().optional().default(null),
});

export const updateCompanyInformationSchema =
  createCompanyInformationSchema.extend({
    removeCompanyLogo: z.boolean().optional(),
  });
