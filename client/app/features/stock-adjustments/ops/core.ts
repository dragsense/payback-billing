import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TCancelStockAdjustmentData,
  type TCreateStockAdjustmentData,
  type TPostStockAdjustmentResponse,
  type TUpdateStockAdjustmentData,
} from "@payback-billing/contracts";
import { CircleCheck, FilePen, Hourglass, SlidersHorizontal } from "lucide-react";
import { notify } from "~/components/layout-ui/toast";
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
import { stockAdjustmentsService } from "../api";
import { stockAdjustmentKeys } from "../query-keys";
import { CancelStockAdjustmentModal } from "../form/cancel-stock-adjustment-modal";
import { StockAdjustmentFormModal } from "../form/stock-adjustment-form-modal";
import { StockAdjustmentList } from "../list/stock-adjustment-list";
import { StockAdjustmentView } from "../view/stock-adjustment-view";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listStockAdjustments");
  invalidateQueriesKey(stockAdjustmentKeys.all);
};

/** Posting, approving and cancelling move stock, so stock figures are stale too. */
const onStockMoved = (result: unknown, vars: unknown, ops: OpsBag) => {
  onSuccess(result, vars, ops);
  invalidateQueriesKey(productKeys.all);
  invalidateQueriesKey(inventoryMovementKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, ["status", "reason"]),
});

const permission = (action: EPermissionAction | EPermissionExtraAction) => ({
  resource: EResource.STOCK_ADJUSTMENTS,
  action,
});

export const stockAdjustmentOpsCore = {
  listStockAdjustments: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { page: 1, limit: 20 },
    queryKey: stockAdjustmentKeys.list,
    invalidateKey: stockAdjustmentKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      stockAdjustmentsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        stockAdjustmentsService.getListStats(listQuery(params)),
      cards: [
        {
          key: "total",
          label: "listStats.stockAdjustments",
          icon: SlidersHorizontal,
        },
        { key: "draft", label: "listStats.draft", icon: FilePen },
        {
          key: "pendingApproval",
          label: "listStats.pendingApproval",
          icon: Hourglass,
        },
        { key: "posted", label: "listStats.posted", icon: CircleCheck },
      ],
    },
    component: StockAdjustmentList,
    auto: false,
  },
  /**
   * One adjustment with its items. Opened to view it; the edit form reads
   * the same op for the items the list rows do not carry.
   */
  getStockAdjustment: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      stockAdjustmentKeys.detail(String(params.id ?? "")),
    invalidateKey: stockAdjustmentKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return stockAdjustmentsService.getOne(id);
    },
    component: StockAdjustmentView,
    auto: true,
  },
  createStockAdjustment: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.CREATE),
    mutate: (body: unknown) =>
      stockAdjustmentsService.create(body as TCreateStockAdjustmentData),
    component: StockAdjustmentFormModal,
    auto: true,
    onSuccess,
  },
  updateStockAdjustment: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.UPDATE),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as {
        id: string;
      } & TUpdateStockAdjustmentData;
      return stockAdjustmentsService.update(id, body);
    },
    component: StockAdjustmentFormModal,
    auto: true,
    onSuccess,
  },
  /**
   * Its own grant (`stock_adjustments:post`). Above the business's approval
   * limit, a poster without `approve` only sends it for approval — the
   * server's message says which happened.
   */
  postStockAdjustment: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.POST),
    mutate: (vars: unknown) =>
      stockAdjustmentsService.postDocument((vars as { id: string }).id),
    confirm: {
      title: () => opT("stockAdjustments.post.title"),
      description: () => opT("stockAdjustments.post.description"),
      confirmLabel: () => opT("stockAdjustments.post.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: (result: unknown, vars: unknown, ops: OpsBag) => {
      const posted = result as TPostStockAdjustmentResponse | null;
      if (posted?.awaitingApproval) notify.info(posted.message);
      else if (posted?.message) notify.success(posted.message);
      onStockMoved(result, vars, ops);
    },
  },
  approveStockAdjustment: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.APPROVE),
    mutate: (vars: unknown) =>
      stockAdjustmentsService.approve((vars as { id: string }).id),
    confirm: {
      title: () => opT("stockAdjustments.approve.title"),
      description: () => opT("stockAdjustments.approve.description"),
      confirmLabel: () => opT("stockAdjustments.approve.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: onStockMoved,
  },
  /** Reverses a posted adjustment — opened with it, to ask for the reason. */
  cancelStockAdjustment: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.CANCEL),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as {
        id: string;
      } & TCancelStockAdjustmentData;
      return stockAdjustmentsService.cancel(id, body);
    },
    component: CancelStockAdjustmentModal,
    auto: true,
    onSuccess: onStockMoved,
  },
  deleteStockAdjustment: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.DELETE),
    mutate: (vars: unknown) =>
      stockAdjustmentsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
