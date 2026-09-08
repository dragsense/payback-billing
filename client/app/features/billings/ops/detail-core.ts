import {
  EPermissionAction,
  EResource,
  type TBillingStatusChangeData,
  type TPayBillingData,
  type TUpdateBillingData,
  type TUpdateBillingNotesData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { billingsService } from "../api";
import { billingKeys } from "../query-keys";
import {
  CancelBillingModal,
  FailBillingModal,
  RefundBillingModal,
} from "../form/billing-status-change-modal";
import { BillingFormModal } from "../form/billing-form-modal";
import { EditBillingNotesModal } from "../form/edit-billing-notes-modal";
import { PayBillingModal } from "../form/pay-billing-modal";
import { BillingDetail } from "../view/billing-detail";

const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getBilling");
  refetchOp(ops, "getBillingHistory");
  invalidateQueriesKey(billingKeys.all);
};

export const billingDetailOpsCore = {
  getBilling: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      billingKeys.detail(String(params.id ?? "")),
    invalidateKey: billingKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return billingsService.getOne(id);
    },
    component: BillingDetail,
    auto: false,
  },
  /** `GET /billings/:id/history` — independent of `getBilling`, own pagination. */
  getBillingHistory: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { billingId: "", page: 1, limit: 20 },
    queryKey: (params: Record<string, unknown>) =>
      billingKeys.history(String(params.billingId ?? ""), {
        page: params.page,
        limit: params.limit,
      }),
    invalidateKey: billingKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const billingId =
        typeof params.billingId === "string" ? params.billingId : "";
      if (!billingId) {
        return Promise.resolve({
          data: [],
          page: 1,
          limit: 20,
          total: 0,
          lastPage: 1,
          hasNextPage: false,
        });
      }
      return billingsService.getHistory(billingId, {
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
      });
    },
    auto: false,
  },
  updateBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBillingData;
      return billingsService.update(id, body);
    },
    component: BillingFormModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  updateBillingNotes: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateBillingNotesData;
      return billingsService.updateNotes(id, body);
    },
    component: EditBillingNotesModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  /**
   * Also composed into the billings list page (`pickOps(billingDetailOpsCore,
   * ["payBilling"])`) so a "Pay" quick action can open this same modal
   * without opening the detail page first.
   */
  payBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TPayBillingData;
      return billingsService.pay(id, body);
    },
    component: PayBillingModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  cancelBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TBillingStatusChangeData;
      return billingsService.cancel(id, body);
    },
    component: CancelBillingModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  refundBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TBillingStatusChangeData;
      return billingsService.refund(id, body);
    },
    component: RefundBillingModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  markBillingFailed: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TBillingStatusChangeData;
      return billingsService.markFailed(id, body);
    },
    component: FailBillingModal,
    auto: true,
    onSuccess: refreshDetail,
  },
  /**
   * `PATCH /billings/:id/restore` — undoes a soft delete. Not surfaced in any
   * UI yet: `GET /billings` always filters `deletedAt IS NULL` and there is
   * no "show deleted" view to reach a deleted billing from, so this op has no
   * reachable trigger today. Wired here (rather than left undone) so the
   * moment a deleted-billings view exists, it's a one-line `useOp` away.
   */
  restoreBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return billingsService.restore(id);
    },
    auto: false,
    onSuccess: refreshDetail,
  },
  duplicateBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.CREATE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return billingsService.duplicate(id);
    },
    auto: false,
    onSuccess: refreshDetail,
  },
  sendBillingEmail: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return billingsService.sendEmail(id);
    },
    auto: false,
    onSuccess: refreshDetail,
  },
  deleteBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return billingsService.remove(id);
    },
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, _ops: OpsBag) => {
      invalidateQueriesKey(billingKeys.all);
    },
  },
} satisfies Record<string, OpConfig>;
