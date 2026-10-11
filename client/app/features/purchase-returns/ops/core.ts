import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TCancelPurchaseReturnData,
  type TCreatePurchaseReturnData,
  type TUpdatePurchaseReturnData,
} from "@payback-billing/contracts";
import { CircleCheck, FilePen, Undo2, Wallet } from "lucide-react";
import { pickDefined } from "~/lib/api";
import { opT } from "~/locales";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { inventoryMovementKeys } from "~/features/inventory-movements/query-keys";
import { productKeys } from "~/features/products/query-keys";
import { purchaseKeys } from "~/features/purchases/query-keys";
import { purchaseReturnsService } from "../api";
import { purchaseReturnKeys } from "../query-keys";
import { ApplyCreditModal } from "../form/apply-credit-modal";
import { CancelPurchaseReturnModal } from "../form/cancel-purchase-return-modal";
import { PurchaseReturnFormModal } from "../form/purchase-return-form-modal";
import { PurchaseReturnList } from "../list/purchase-return-list";
import { PurchaseReturnView } from "../view/purchase-return-view";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listPurchaseReturns");
  invalidateQueriesKey(purchaseReturnKeys.all);
};

/**
 * Posting and cancelling move stock and change what an invoice is owed, so
 * stock figures and the invoices are stale too.
 */
const onPosted = (result: unknown, vars: unknown, ops: OpsBag) => {
  onSuccess(result, vars, ops);
  invalidateQueriesKey(productKeys.all);
  invalidateQueriesKey(inventoryMovementKeys.all);
  invalidateQueriesKey(purchaseKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, ["status", "supplierId"]),
});

/** A sum of money on a stat card, to two places. */
const money2 = (value: number) =>
  value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const permission = (action: EPermissionAction | EPermissionExtraAction) => ({
  resource: EResource.PURCHASE_RETURNS,
  action,
});

export const purchaseReturnOpsCore = {
  listPurchaseReturns: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { page: 1, limit: 20 },
    queryKey: purchaseReturnKeys.list,
    invalidateKey: purchaseReturnKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      purchaseReturnsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        purchaseReturnsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.purchaseReturns", icon: Undo2 },
        { key: "draft", label: "listStats.draft", icon: FilePen },
        { key: "posted", label: "listStats.posted", icon: CircleCheck },
        {
          key: "returnedValue",
          label: "listStats.returnedValue",
          icon: Wallet,
          format: money2,
        },
      ],
    },
    component: PurchaseReturnList,
    auto: false,
  },
  /**
   * One return with its items. Opened to view it; the edit form reads the
   * same op for the items the list rows do not carry.
   */
  getPurchaseReturn: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      purchaseReturnKeys.detail(String(params.id ?? "")),
    invalidateKey: purchaseReturnKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return purchaseReturnsService.getOne(id);
    },
    component: PurchaseReturnView,
    auto: true,
  },
  createPurchaseReturn: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.CREATE),
    mutate: (body: unknown) =>
      purchaseReturnsService.create(body as TCreatePurchaseReturnData),
    component: PurchaseReturnFormModal,
    auto: true,
    onSuccess,
  },
  updatePurchaseReturn: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.UPDATE),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdatePurchaseReturnData;
      return purchaseReturnsService.update(id, body);
    },
    component: PurchaseReturnFormModal,
    auto: true,
    onSuccess,
  },
  /** Its own grant (`purchase_returns:post`) — saving a draft moves nothing. */
  postPurchaseReturn: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.POST),
    mutate: (vars: unknown) =>
      purchaseReturnsService.postDocument((vars as { id: string }).id),
    confirm: {
      title: () => opT("purchaseReturns.post.title"),
      description: () => opT("purchaseReturns.post.description"),
      confirmLabel: () => opT("purchaseReturns.post.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: onPosted,
  },
  /**
   * Sets the credit a posted return is holding against an unpaid invoice —
   * opened with the return, to pick the invoice. The same grant as posting.
   */
  applyPurchaseReturnCredit: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.POST),
    mutate: (vars: unknown) => {
      const { id, purchaseId } = vars as { id: string; purchaseId: string };
      return purchaseReturnsService.applyCredit(id, purchaseId);
    },
    component: ApplyCreditModal,
    auto: true,
    onSuccess: onPosted,
  },
  /** Reverses a posted return — opened with it, to ask for the reason. */
  cancelPurchaseReturn: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.CANCEL),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TCancelPurchaseReturnData;
      return purchaseReturnsService.cancel(id, body);
    },
    component: CancelPurchaseReturnModal,
    auto: true,
    onSuccess: onPosted,
  },
  deletePurchaseReturn: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.DELETE),
    mutate: (vars: unknown) =>
      purchaseReturnsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
