import {
  EPermissionAction,
  EResource,
  type TCreateRoleData,
  type TUpdateRoleData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { rolesService } from "../api";
import { roleKeys } from "../query-keys";
import { RoleFormModal } from "../form/role-form-modal";
import { RoleList } from "../list/role-list";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listRoles");
  invalidateQueriesKey(roleKeys.lists());
};

export const roleOpsCore = {
  listRoles: {
    kind: "query" as const,
    permission: {
      resource: EResource.ROLES,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: roleKeys.list,
    invalidateKey: roleKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      rolesService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        search: typeof params.search === "string" ? params.search : undefined,
        _relations: ["rolePermissions", "rolePermissions.permission"],
      }),
    component: RoleList,
    auto: false,
  },
  /**
   * Roles as data only — no component. Other modules pick this and render
   * `RolesSelect` themselves (e.g. the staff form).
   */
  listRoleOptions: {
    kind: "query" as const,
    permission: {
      resource: EResource.ROLES,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 100 },
    queryKey: roleKeys.options,
    invalidateKey: roleKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      rolesService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 100),
      }),
    auto: false,
  },
  createRole: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.ROLES,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) => rolesService.create(body as TCreateRoleData),
    component: RoleFormModal,
    auto: true,
    onSuccess,
  },
  updateRole: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.ROLES,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateRoleData;
      return rolesService.update(id, body);
    },
    component: RoleFormModal,
    auto: true,
    onSuccess,
  },
  deleteRole: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.ROLES,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) => rolesService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
