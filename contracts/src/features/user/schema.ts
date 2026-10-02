import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema.js";
import { z } from "zod";
import { field } from "../../lib/field-meta";
import { EUserGender, EUserLevels } from "./enum";

/** `GET /users` — the users page's filter bar (and the owner pickers' search). */
export const userListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Name or email",
    order: 1,
  }),
  level: field(z.coerce.number().int().optional(), {
    type: "select",
    label: "Level",
    filter: "eq",
    order: 2,
    options: Object.values(EUserLevels)
      .filter((value): value is EUserLevels => typeof value === "number")
      .map((value) => ({ label: EUserLevels[value], value: String(value) })),
  }),
  isActive: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "Active only",
    filter: "bool",
    order: 3,
  }),
  createdAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Added",
    filter: "between",
    order: 4,
  }),
});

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
  dateOfBirth: field(
    z.coerce
      .date()
      // Checked per call, not at load — `.max(new Date())` would freeze "today".
      .refine((date) => date <= new Date(), {
        message: "Date of birth cannot be in the future",
      })
      .optional(),
    {
      type: "date",
      label: "Date of birth",
      order: 5,
    },
  ),
});

/**
 * PATCH /users/:id — the person's own fields.
 *
 * `isActive` is here rather than on a separate route: blocking a login is an
 * edit of the user, and it is what "deactivate" means for an owner or a client.
 */
export const updateUserSchema = createUserSchema.partial().extend({
  isActive: field(z.boolean().optional(), {
    type: "switch",
    label: "Active",
    order: 10,
  }),
});

/**
 * "Pick an existing user, or create a new one" — the shared shape behind the
 * owner picker on business create, client create and inline company create.
 *
 * `mode: "existing"` carries only the id; the server loads and validates that
 * user. `mode: "new"` carries the full create payload and goes through
 * `UsersService.createUser` exactly as before, generating a temp password.
 */
export const ownerRefSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("existing"),
    userId: field(z.string().uuid(), {
      type: "combobox",
      label: "User",
      required: true,
      order: 1,
    }),
  }),
  z.object({ mode: z.literal("new") }).merge(createUserSchema),
]);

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

/**
 * PATCH /users/:id/password — an admin or the platform owner sets someone
 * else's login password. No current password and no OTP: the caller is
 * already trusted by permission, not by knowing the old secret. Same shape
 * as the business-owner reset, but addressed by user id, so it serves a
 * client's portal user and a staff account just as well.
 */
export const setUserPasswordSchema = z
  .object({
    newPassword: field(z.string().min(8), {
      type: "password",
      label: "New password",
      required: true,
      order: 1,
    }),
    confirmPassword: field(z.string().min(8), {
      type: "password",
      label: "Confirm password",
      required: true,
      order: 2,
    }),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
