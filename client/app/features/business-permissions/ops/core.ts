import {
  EPermissionAction,
  EResource,
  type TSetBusinessPermissionAccessData,
} from "@payback-billing/contracts";
import { permissionKeys } from "~/features/permissions";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { businessPermissionsService } from "../api";
import { businessPermissionKeys } from "../query-keys";
import { BusinessPermissionsList } from "../view/business-permissions-list";

export const businessPermissionOpsCore = {
  listBusinessPermissions: {
    kind: "query" as const,
    permission: {
      resource: EResource.ROLES,
      action: EPermissionAction.READ,
    },
    initialParams: {},
    queryKey: businessPermissionKeys.list,
    invalidateKey: businessPermissionKeys.all,
    fetch: () => businessPermissionsService.list(),
    component: BusinessPermissionsList,
    auto: false,
  },
  setBusinessPermissionAccess: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.ROLES,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      businessPermissionsService.setAllowed(
        vars as TSetBusinessPermissionAccessData,
      ),
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "listBusinessPermissions");
      // The role and staff pickers read the filtered catalog.
      invalidateQueriesKey(permissionKeys.all);
    },
  },
} satisfies Record<string, OpConfig>;
