import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { EPermissionAction } from "../permission/enum.js";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

/** Catalog row (`permissions`) — `name` is `resource:action`. */
export const permissionSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  displayName: z.string(),
  description: z.string().nullable(),
  action: z.nativeEnum(EPermissionAction),
  resourceId: z.string().uuid(),
  isSystem: z.boolean(),
});

/**
 * A catalog row as the platform owner manages it: which module it belongs to,
 * and whether businesses may be given it (roles, staff).
 */
export const businessPermissionSchema = permissionSchema.extend({
  resourceName: z.string(),
  resourceDisplayName: z.string(),
  allowedForBusiness: z.boolean(),
});

/** `PATCH /business-permissions` — allow or disallow a set of permissions for businesses. */
export const setBusinessPermissionAccessSchema = z.object({
  permissionIds: z.array(z.string().uuid()).min(1),
  allowed: z.boolean(),
});

/** `role_permissions` link, with the permission when `_relations` asks for it. */
export const rolePermissionSchema = z.object({
  id: z.string().uuid(),
  roleId: z.string().uuid(),
  permissionId: z.string().uuid(),
  permission: permissionSchema.nullish(),
});

export const roleSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid().nullable(),
  name: z.string(),
  code: z.string(),
  description: z.string().nullable(),
  isSystem: z.boolean(),
  rolePermissions: z.array(rolePermissionSchema).optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/** POST /roles — `code` defaults to a slug of `name` server-side. */
export const createRoleSchema = z.object({
  name: field(z.string().trim().min(1).max(100), {
    type: "text",
    label: "Name",
    required: true,
    order: 1,
  }),
  code: field(
    z.preprocess(
      emptyToNull,
      z
        .string()
        .trim()
        .max(50)
        .regex(/^[a-z0-9_-]+$/)
        .nullable()
        .optional(),
    ),
    {
      type: "text",
      label: "Code",
      order: 2,
    },
  ),
  description: field(
    z.preprocess(emptyToNull, z.string().max(5000).nullable().optional()),
    {
      type: "textarea",
      label: "Description",
      order: 3,
    },
  ),
  permissionIds: field(z.array(z.string().uuid()).min(1), {
    type: "hidden",
    label: "Permissions",
    required: true,
    order: 4,
  }),
});

export const updateRoleSchema = createRoleSchema.partial();

export const roleListQuerySchema = querySchema;

/** GET /roles/permissions — the grantable catalog, unpaginated. */
export const permissionListQuerySchema = z.object({
  search: z.string().optional(),
});
