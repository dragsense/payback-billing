import {
  EPermissionAction,
  EResource,
  EUserLevels,
  type TOperatorTwoFactorData,
  type TSetUserPasswordData,
  type TUpdateUserData,
} from "@payback-billing/contracts";
import { BadgeCheck, UserCheck, UserX, Users } from "lucide-react";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { opT } from "~/locales";
import { usersService } from "../api";
import { userKeys } from "../query-keys";
import { UserPickerField } from "../view/user-picker-field";
import { UserFormModal } from "../form/user-form-modal";
import { SetUserPasswordModal } from "../form/set-user-password-modal";
import { UserDetail } from "../view/user-detail";
import { UsersList } from "../list/users-list";

/**
 * Shared by any detail page that shows the person behind a record (a
 * business owner, a client's portal user, …) — picked with `pickOps` the
 * same way company-information and api-key ops are, so no feature re-declares
 * the query.
 */
const refreshUsers = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listUsers");
  invalidateQueriesKey(userKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => {
  const level = params.level;
  return {
    page: Number(params.page ?? 1),
    limit: Number(params.limit ?? 20),
    search:
      typeof params.search === "string" && params.search
        ? params.search
        : undefined,
    level: level !== undefined && level !== "" ? Number(level) : undefined,
    isActive: params.isActive === true || undefined,
    createdAt: params.createdAt as never,
    deleted: params.deleted === true || undefined,
  };
};

export const userOpsCore = {
  /** The users page: every account, with search, level and trash filters. */
  listUsers: {
    kind: "query" as const,
    permission: {
      resource: EResource.USERS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: userKeys.list,
    invalidateKey: userKeys.all,
    fetch: (params: Record<string, unknown>) =>
      usersService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        usersService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.users", icon: Users },
        { key: "active", label: "listStats.active", icon: UserCheck },
        { key: "inactive", label: "listStats.inactive", icon: UserX },
        { key: "verified", label: "listStats.verified", icon: BadgeCheck },
      ],
    },
    component: UsersList,
    auto: false,
  },
  /** Soft delete + login disabled; the server refuses owners of live records. */
  deleteUser: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.USERS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) => usersService.remove((vars as { id: string }).id),
    confirm: {
      tone: "destructive" as const,
      title: () => opT("users.deleteConfirm.title"),
      description: () => opT("users.deleteConfirm.description"),
      confirmLabel: () => opT("users.deleteConfirm.confirmLabel"),
    },
    auto: false,
    onSuccess: refreshUsers,
  },
  restoreUser: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.USERS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => usersService.restore((vars as { id: string }).id),
    confirm: {
      title: () => opT("users.restoreConfirm.title"),
      description: () => opT("users.restoreConfirm.description"),
      confirmLabel: () => opT("users.restoreConfirm.confirmLabel"),
    },
    auto: false,
    onSuccess: refreshUsers,
  },
  /**
   * Edit the person behind a record. Its own endpoint, so a business or client
   * form never rewrites the users table as a side effect of saving itself.
   */
  // Operators only, as on the server; everyone else edits themselves via `/users/me`.
  updateUser: {
    kind: "mutation" as const,
    allowedUserLevels: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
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
      refetchOp(ops, "listUsers");
      invalidateQueriesKey(userKeys.all);
    },
  },
  /**
   * An operator sets one account's login password — the client detail page's
   * portal user, a staff account. Opened with `{ userId, email }`; the server
   * signs that account out everywhere.
   */
  setUserPassword: {
    kind: "mutation" as const,
    allowedUserLevels: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
    permission: {
      resource: EResource.USERS,
      action: EPermissionAction.UPDATE,
    },
    toast: false as const,
    mutate: (vars: unknown) => {
      const { userId, ...body } = vars as TSetUserPasswordData & {
        userId: string;
      };
      return usersService.setPassword(userId, body);
    },
    component: SetUserPasswordModal,
    auto: true,
    onError: (error: Error) => {
      console.error("[user.setUserPassword]", error.message);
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
    component: UserDetail,
    auto: false,
  },
  /** One user's two-step methods — operators only, as on the server. */
  getUserTwoFactor: {
    kind: "query" as const,
    allowedUserLevels: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
    permission: {
      resource: EResource.USERS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      userKeys.twoFactor(String(params.id ?? "")),
    invalidateKey: userKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return usersService.getTwoFactor(id);
    },
    auto: false,
  },
  /** Email on/off, app off — confirmed with the operator's own password. */
  setUserTwoFactor: {
    kind: "mutation" as const,
    allowedUserLevels: [EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF],
    permission: {
      resource: EResource.USERS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TOperatorTwoFactorData;
      return usersService.setTwoFactor(id, body);
    },
    toast: false as const,
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getUserTwoFactor");
    },
  },
} satisfies Record<string, OpConfig>;
