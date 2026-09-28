import {
  EPermissionAction,
  EResource,
  type TUpdateUserData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { usersService } from "../api";
import { userKeys } from "../query-keys";
import { UserPickerField } from "../view/user-picker-field";
import { UserFormModal } from "../form/user-form-modal";
import { OwnerDetail } from "../view/owner-detail";

/**
 * Shared by any detail page that shows the person behind a record (a
 * business owner, a client's portal user, …) — picked with `pickOps` the
 * same way company-information and api-key ops are, so no feature re-declares
 * the query.
 */
export const userOpsCore = {
  /**
   * Edit the person behind a record. Its own endpoint, so a business or client
   * form never rewrites the users table as a side effect of saving itself.
   */
  updateUser: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.USERS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateUserData;
      return usersService.update(id, body);
    },
    component: UserFormModal,
    auto: true,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getUser");
      invalidateQueriesKey(userKeys.all);
    },
  },
  /**
   * People to choose from, with its own picker UI.
   *
   * Business and client create both offer "use an existing person instead of
   * making a new one", and both mount this op as that control — so the query,
   * its server-side search and the combobox live here rather than in either
   * form.
   */
  pickUser: {
    kind: "query" as const,
    permission: {
      resource: EResource.USERS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: userKeys.picker,
    invalidateKey: userKeys.all,
    fetch: (params: Record<string, unknown>) =>
      usersService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        search:
          typeof params.search === "string" && params.search
            ? params.search
            : undefined,
      }),
    component: UserPickerField,
    auto: false,
  },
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
    component: OwnerDetail,
    auto: false,
  },
} satisfies Record<string, OpConfig>;
