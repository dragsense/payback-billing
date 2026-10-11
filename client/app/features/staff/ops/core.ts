import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  staffSlipQuerySchema,
  type TCreateStaffData,
  type TCreateStaffPaymentData,
  type TUpdateStaffData,
} from "@payback-billing/contracts";
import { KeyRound, UserCheck, UserX, Users } from "lucide-react";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { pickDefined } from "~/lib/api";
import { staffService } from "../api";
import { staffKeys } from "../query-keys";
import { StaffFormModal } from "../form/staff-form-modal";
import { StaffPaymentModal } from "../form/staff-payment-modal";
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

/** A payment changes the staff member's totals, history and the month's slip. */
const onPaymentSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getStaff");
  refetchOp(ops, "getStaffSlip");
  invalidateQueriesKey(staffKeys.lists());
  invalidateQueriesKey(staffKeys.slips());
};

type TPaymentVars = { id: string; paymentId?: string } & TCreateStaffPaymentData;

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  isActive: params.isActive === true || undefined,
  deleted: params.deleted === true || undefined,
  ...pickDefined(params, ["payType", "createdAt"]),
});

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
        ...listQuery(params),
        // Roles / direct grants prefill the edit form.
        _relations: ["user", "user.roles", "user.permissions"],
      }),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        staffService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.staff", icon: Users },
        { key: "active", label: "listStats.active", icon: UserCheck },
        { key: "inactive", label: "listStats.inactive", icon: UserX },
        { key: "portalAccess", label: "listStats.portalAccess", icon: KeyRound },
      ],
    },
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
  /**
   * `POST /staff/:id/payments` — opened with the staff member. Recording pay
   * is its own grant (`staff:pay`), apart from editing the staff record.
   */
  addStaffPayment: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionExtraAction.PAY,
    },
    mutate: (vars: unknown) => {
      const { id, paymentId: _paymentId, ...body } = vars as TPaymentVars;
      return staffService.addPayment(id, body);
    },
    component: StaffPaymentModal,
    auto: true,
    onSuccess: onPaymentSuccess,
  },
  /**
   * `PATCH /staff/:id/payments/:paymentId` — the same form, opened with
   * `{ staff, payment }`.
   */
  updateStaffPayment: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionExtraAction.PAY,
    },
    mutate: (vars: unknown) => {
      const { id, paymentId, ...body } = vars as TPaymentVars;
      return staffService.updatePayment(id, String(paymentId), body);
    },
    component: StaffPaymentModal,
    auto: true,
    onSuccess: onPaymentSuccess,
  },
  /** Params are set by the pay section; idle until both id and month are set. */
  getStaffSlip: {
    kind: "query" as const,
    permission: {
      resource: EResource.STAFF,
      action: EPermissionExtraAction.VIEW_PAY,
    },
    initialParams: { id: "", month: "", payType: "" },
    queryKey: staffKeys.slip,
    invalidateKey: staffKeys.slips(),
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      const query = staffSlipQuerySchema.safeParse({
        month: params.month,
        payType: params.payType || undefined,
      });
      if (!id || !query.success) return Promise.resolve(null);
      return staffService.slip(id, query.data);
    },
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
