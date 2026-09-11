import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import {
  createUserSchema,
  updateUserSchema,
  userSchema,
} from "../user/schema.js";

export const staffSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  tenantId: z.string().uuid().nullable(),
  specialization: z.string().nullable(),
  experience: z.number().int().nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  /** `user.roles` / `user.permissions` present when requested via `_relations`. */
  user: userSchema
    .extend({
      roles: z.array(z.object({ roleId: z.string().uuid() })).optional(),
      permissions: z
        .array(z.object({ permissionId: z.string().uuid() }))
        .optional(),
    })
    .nullish(),
});


const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

/** POST /staff — portal user + optional specialization/experience (Payback). */
export const createStaffSchema = z.object({
  user: createUserSchema,
  specialization: field(
    z.preprocess(
      emptyToNull,
      z.string().max(255).nullable().optional(),
    ),
    {
      type: "text",
      label: "Specialization",
      order: 4,
    },
  ),
  experience: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().int().min(0).max(80).nullable().optional(),
    ),
    {
      type: "number",
      label: "Experience (years)",
      order: 5,
    },
  ),
  /** Roles granted to the staff user (`user_roles`) — replaces on update. */
  roleIds: field(z.array(z.string().uuid()).optional(), {
    type: "hidden",
    label: "Roles",
    order: 6,
  }),
  /** Direct grants on top of roles (`user_permissions`) — replaces on update. */
  permissionIds: field(z.array(z.string().uuid()).optional(), {
    type: "hidden",
    label: "Permissions",
    order: 7,
  }),
});

/** PATCH /staff/:id — same form as create, all optional. */
export const updateStaffSchema = createStaffSchema.partial().extend({
  user: updateUserSchema.optional(),
});


export const staffListQuerySchema = querySchema;
