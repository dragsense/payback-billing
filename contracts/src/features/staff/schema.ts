import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema.js";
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
  /** Whether this staff member may use the business portal. */
  portalAccess: z.boolean().optional(),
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
  /**
   * Whether this staff member may use the business portal. Off keeps the
   * record and its history, and turns every portal request away.
   */
  portalAccess: field(z.boolean().optional(), {
    type: "switch",
    label: "Portal access",
    order: 6,
  }),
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


/**
 * Staff list filters — `search` spans the user's name, email and
 * specialization; `isActive` is that user's login state.
 */
export const staffListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Name, email or specialization",
    order: 1,
  }),
  isActive: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "Active only",
    filter: "bool",
    filterColumn: "user.isActive",
    order: 2,
  }),
  createdAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Added",
    filter: "between",
    order: 3,
  }),
});
