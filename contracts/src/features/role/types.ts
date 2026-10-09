import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  createRoleSchema,
  permissionListQuerySchema,
  roleListQuerySchema,
  updateRoleSchema,
  setBusinessPermissionAccessSchema,
} from "./schema.js";
import type { IRole } from "./interface.js";

export type TCreateRoleData = z.infer<typeof createRoleSchema>;
export type TUpdateRoleData = z.infer<typeof updateRoleSchema>;
export type TRoleListQuery = z.infer<typeof roleListQuerySchema>;
export type TPermissionListQuery = z.infer<typeof permissionListQuerySchema>;

/** Create only — message + created role. */
export type TCreateRoleResponse = IMessageResponse & {
  role: IRole;
};

export type TSetBusinessPermissionAccessData = z.infer<
  typeof setBusinessPermissionAccessSchema
>;
