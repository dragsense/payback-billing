export {
  permissionSchema,
  rolePermissionSchema,
  roleSchema,
  createRoleSchema,
  updateRoleSchema,
  roleListQuerySchema,
  permissionListQuerySchema,
} from "./schema.js";
export type { IPermission, IRolePermission, IRole } from "./interface.js";
export type {
  TCreateRoleData,
  TUpdateRoleData,
  TRoleListQuery,
  TPermissionListQuery,
  TCreateRoleResponse,
} from "./types.js";
