import { EPermissionAction, EResource } from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { usersService } from "../api";
import { userKeys } from "../query-keys";

/**
 * Shared by any detail page that shows the person behind a record (a
 * business owner, a client's portal user, …) — picked with `pickOps` the
 * same way company-information and api-key ops are, so no feature re-declares
 * the query.
 */
export const userOpsCore = {
  getUser: {
    kind: "query" as const,
    permission: {
      resource: EResource.USERS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      userKeys.detail(String(params.id ?? "")),
    invalidateKey: userKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return usersService.getOne(id);
    },
    auto: false,
  },
} satisfies Record<string, OpConfig>;
