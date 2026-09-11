import type {
  IPermission,
  TPermissionListQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/** Read-only permission catalog — served under `/roles/permissions`. */
class PermissionsService extends BaseService<IPermission> {
  constructor() {
    super("/roles");
  }

  /** What the signed-in user may grant (unpaginated). */
  list(query: Partial<TPermissionListQuery> = {}) {
    return this.getAll<IPermission>(query, "/permissions");
  }
}

export const permissionsService = new PermissionsService();
