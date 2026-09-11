import { EPermissionAction, EResource } from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { permissionsService } from "../api";
import { permissionKeys } from "../query-keys";

/**
 * Data-only ops — no component. Other modules pick these into their page
 * store and render `PermissionsSelect` themselves (role form, staff form).
 */
export const permissionOpsCore = {
  listPermissionOptions: {
    kind: "query" as const,
    permission: {
      resource: EResource.ROLES,
      action: EPermissionAction.READ,
    },
    initialParams: {},
    queryKey: permissionKeys.options,
    invalidateKey: permissionKeys.all,
    fetch: () => permissionsService.list(),
    auto: false,
  },
} satisfies Record<string, OpConfig>;
