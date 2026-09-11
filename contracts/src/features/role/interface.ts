import type { z } from "zod";
import type {
  permissionSchema,
  rolePermissionSchema,
  roleSchema,
} from "./schema.js";

export interface IPermission extends z.infer<typeof permissionSchema> {}

export interface IRolePermission extends z.infer<typeof rolePermissionSchema> {}

export interface IRole extends z.infer<typeof roleSchema> {}
