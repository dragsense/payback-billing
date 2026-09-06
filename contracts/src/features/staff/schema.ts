import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";

export const staffSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  tenantId: z.string().uuid().nullable(),
  specialization: z.string().nullable(),
  experience: z.number().int().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createStaffUserSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
});

/** POST /staff — portal user + optional specialization/experience (Payback). */
export const createStaffSchema = z.object({
  user: createStaffUserSchema,
  specialization: z.string().max(255).nullable().optional(),
  experience: z.coerce.number().int().min(0).max(80).nullable().optional(),
});

/** PATCH /staff/:id — same form as create, all optional. */
export const updateStaffSchema = z.object({
  user: createStaffUserSchema.partial().optional(),
  specialization: z.string().max(255).nullable().optional(),
  experience: z.coerce.number().int().min(0).max(80).nullable().optional(),
});

export const staffListQuerySchema = listQuerySchema;
