import {
  EPermissionAction,
  EResource,
  type TCreateStaffData,
  type TUpdateStaffData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { staffService } from "../api";
import { staffKeys } from "../query-keys";
import { StaffFormModal } from "../form/staff-form-modal";
import { StaffList } from "../list/staff-list";
import { StaffDetail } from "../view/staff-detail";

/**
 * Every op staff owns — list page and detail page alike. Pages pick what
 * they need (`list.ts`, `detail.ts`).
 */
const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listStaff");
  // On the detail page, where the edit form is opened from the staff member.
  refetchOp(ops, "getStaff");
  invalidateQueriesKey(staffKeys.lists());
};

export const staffOpsCore = {
  listStaff: {
    kind: "query" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: staffKeys.list,
    invalidateKey: staffKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      staffService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        search: typeof params.search === "string" ? params.search : undefined,
        deleted: params.deleted === true || undefined,
        // Roles / direct grants prefill the edit form.
        _relations: ["user", "user.roles", "user.permissions"],
      }),
    component: StaffList,
    auto: false,
  },
  createStaff: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) => staffService.create(body as TCreateStaffData),
    component: StaffFormModal,
    auto: true,
    onSuccess,
  },
  updateStaff: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateStaffData;
      return staffService.update(id, body);
    },
    component: StaffFormModal,
    auto: true,
    onSuccess,
  },
  /**
   * `PATCH /staff/:id` — the staff member's portal access, switched straight
   * from the detail page (no form of its own).
   */
  updateStaffPortal: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, portalAccess } = vars as { id: string; portalAccess: boolean };
      return staffService.update(id, { portalAccess });
    },
    auto: false,
    onSuccess,
  },
  getStaff: {
    kind: "query" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      staffKeys.detail(String(params.id ?? "")),
    invalidateKey: staffKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return staffService.getOne(id);
    },
    component: StaffDetail,
    auto: false,
  },
  deleteStaff: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) => staffService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
  restoreStaff: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => staffService.restore((vars as { id: string }).id),
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
