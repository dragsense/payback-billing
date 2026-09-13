import { timestampSchema } from "../../common/schema.js";
import { z } from "zod";
import { field } from "../../lib/field-meta";
import { EUserGender } from "./enum";

export const createUserSchema = z.object({
  firstName: field(z.string().trim().min(1).max(100), {
    type: "text",
    label: "First name",
    required: true,
    order: 1,
  }),
  lastName: field(z.string().trim().min(1).max(100), {
    type: "text",
    label: "Last name",
    required: true,
    order: 2,
  }),
  email: field(z.string().trim().email().max(255), {
    type: "email",
    label: "Email",
    required: true,
    order: 3,
  }),
  gender: field(z.nativeEnum(EUserGender).optional(), {
    type: "select",
    label: "Gender",
    order: 4,
  }),
  dateOfBirth: field(z.coerce.date().optional(), {
    type: "date",
    label: "Date of birth",
    order: 5,
  }),
});

export const updateUserSchema = createUserSchema.partial();

export const userSchema = z.object({
  id: z.string().uuid(),
  firstName: z.string().min(1).max(255),
  lastName: z.string().min(1).max(255),
  fullName: z.string().nullable().optional(),
  email: z.string().email(),
  gender: z.nativeEnum(EUserGender).nullable(),
  /** `date` column — `YYYY-MM-DD`. */
  dateOfBirth: z.string().nullable(),
  /** `false` blocks login (deactivated business owner, removed user). */
  isActive: z.boolean().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/** PATCH /users/me/password */
export const changePasswordSchema = z
  .object({
    currentPassword: field(z.string().min(1), {
      type: "password",
      label: "Current password",
      required: true,
      order: 1,
    }),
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
