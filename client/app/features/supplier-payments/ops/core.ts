import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TAllocateSupplierPaymentData,
  type TCancelSupplierPaymentData,
  type TCreateSupplierPaymentData,
  type TUpdateSupplierPaymentData,
} from "@payback-billing/contracts";
import { Ban, CircleCheck, FilePen, HandCoins } from "lucide-react";
import { pickDefined } from "~/lib/api";
import { opT } from "~/locales";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { payableKeys } from "~/features/payables/query-keys";
import { purchaseKeys } from "~/features/purchases/query-keys";
import { supplierPaymentsService } from "../api";
import { supplierPaymentKeys } from "../query-keys";
import { AllocateAdvanceModal } from "../form/allocate-advance-modal";
import { CancelSupplierPaymentModal } from "../form/cancel-supplier-payment-modal";
import { SupplierPaymentFormModal } from "../form/supplier-payment-form-modal";
import { SupplierPaymentList } from "../list/supplier-payment-list";
import { SupplierPaymentView } from "../view/supplier-payment-view";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listSupplierPayments");
  invalidateQueriesKey(supplierPaymentKeys.all);
};

/**
 * Posting, allocating and cancelling change what is owed: the invoices'
 * paid amounts, and so the ledger and the aging.
 */
const onSettled = (result: unknown, vars: unknown, ops: OpsBag) => {
  onSuccess(result, vars, ops);
  invalidateQueriesKey(purchaseKeys.all);
  invalidateQueriesKey(payableKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, ["status", "supplierId", "method"]),
  paymentDate: params.paymentDate as never,
});

export const supplierPaymentOpsCore = {
  listSupplierPayments: {
    kind: "query" as const,
    permission: {
      resource: EResource.SUPPLIER_PAYMENTS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: supplierPaymentKeys.list,
    invalidateKey: supplierPaymentKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      supplierPaymentsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        supplierPaymentsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.supplierPayments", icon: HandCoins },
        { key: "draft", label: "listStats.draft", icon: FilePen },
        { key: "posted", label: "listStats.posted", icon: CircleCheck },
        { key: "cancelled", label: "listStats.cancelled", icon: Ban },
      ],
    },
    component: SupplierPaymentList,
    auto: false,
  },
  /**
   * One payment with its allocations. Opened to view it; the edit form reads
   * the same op for the allocations the list rows do not carry.
   */
  getSupplierPayment: {
    kind: "query" as const,
    permission: {
      resource: EResource.SUPPLIER_PAYMENTS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      supplierPaymentKeys.detail(String(params.id ?? "")),
    invalidateKey: supplierPaymentKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return supplierPaymentsService.getOne(id);
    },
    component: SupplierPaymentView,
    auto: true,
  },
  createSupplierPayment: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIER_PAYMENTS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      supplierPaymentsService.create(body as TCreateSupplierPaymentData),
    component: SupplierPaymentFormModal,
    auto: true,
    onSuccess,
  },
  updateSupplierPayment: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIER_PAYMENTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as {
        id: string;
      } & TUpdateSupplierPaymentData;
      return supplierPaymentsService.update(id, body);
    },
    component: SupplierPaymentFormModal,
    auto: true,
    onSuccess,
  },
  /** Its own grant (`supplier_payments:post`) — a draft settles nothing. */
  postSupplierPayment: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIER_PAYMENTS,
      action: EPermissionExtraAction.POST,
    },
    mutate: (vars: unknown) =>
      supplierPaymentsService.postDocument((vars as { id: string }).id),
    confirm: {
      title: () => opT("supplierPayments.post.title"),
      description: () => opT("supplierPayments.post.description"),
      confirmLabel: () => opT("supplierPayments.post.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: onSettled,
  },
  /** Setting an advance against invoices settles them — the same grant as posting. */
  allocateSupplierPayment: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIER_PAYMENTS,
      action: EPermissionExtraAction.POST,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as {
        id: string;
      } & TAllocateSupplierPaymentData;
      return supplierPaymentsService.allocate(id, body);
    },
    component: AllocateAdvanceModal,
    auto: true,
    onSuccess: onSettled,
  },
  /** Reverses a posted payment — opened with it, to ask for the reason. */
  cancelSupplierPayment: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIER_PAYMENTS,
      action: EPermissionExtraAction.CANCEL,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as {
        id: string;
      } & TCancelSupplierPaymentData;
      return supplierPaymentsService.cancel(id, body);
    },
    component: CancelSupplierPaymentModal,
    auto: true,
    onSuccess: onSettled,
  },
  deleteSupplierPayment: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIER_PAYMENTS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      supplierPaymentsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
