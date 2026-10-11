import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  createRoleSchema,
  permissionListQuerySchema,
  roleListQuerySchema,
  updateRoleSchema,
  setBusinessPermissionAccessSchema,
} from "./schema";
import type { IRole } from "./interface";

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
