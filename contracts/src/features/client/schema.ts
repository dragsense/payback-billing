import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
import {
  createCompanyInformationSchema,
  updateCompanyInformationSchema,
} from "../company-information/schema.js";

export const clientSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  tenantId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createClientUserSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
});

/** POST /clients — portal user + optional company information (Payback). */
export const createClientSchema = z.object({
  user: createClientUserSchema,
  companyInformation: createCompanyInformationSchema.optional(),
});

/** PATCH /clients/:id — same form as create, all optional. */
export const updateClientSchema = z.object({
  user: createClientUserSchema.partial().optional(),
  companyInformation: updateCompanyInformationSchema.optional(),
});

export const clientListQuerySchema = listQuerySchema;
