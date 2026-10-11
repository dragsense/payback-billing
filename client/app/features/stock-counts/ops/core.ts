import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TAddStockCountItemData,
  type TCancelStockCountData,
  type TCreateStockCountData,
  type TPostStockCountResponse,
  type TUpdateStockCountData,
} from "@payback-billing/contracts";
import { Ban, CircleCheck, ClipboardCheck, FilePen } from "lucide-react";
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
import { stockAdjustmentKeys } from "~/features/stock-adjustments/query-keys";
import { stockCountsService } from "../api";
import { stockCountKeys } from "../query-keys";
import { CancelStockCountModal } from "../form/cancel-stock-count-modal";
import { StockCountFormModal } from "../form/stock-count-form-modal";
import { StockCountList } from "../list/stock-count-list";
import { StockCountSheet } from "../view/stock-count-sheet";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listStockCounts");
  invalidateQueriesKey(stockCountKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, ["status"]),
});

const permission = (action: EPermissionAction | EPermissionExtraAction) => ({
  resource: EResource.STOCK_COUNTS,
  action,
});

export const stockCountOpsCore = {
  listStockCounts: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { page: 1, limit: 20 },
    queryKey: stockCountKeys.list,
    invalidateKey: stockCountKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      stockCountsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        stockCountsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.stockCounts", icon: ClipboardCheck },
        { key: "draft", label: "listStats.open", icon: FilePen },
        { key: "posted", label: "listStats.posted", icon: CircleCheck },
        { key: "cancelled", label: "listStats.cancelled", icon: Ban },
      ],
    },
    component: StockCountList,
    auto: false,
  },
  /**
   * One count with every line — the count sheet. While the count is open the
   * sheet is where the counted quantities are typed in.
   */
  getStockCount: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      stockCountKeys.detail(String(params.id ?? "")),
    invalidateKey: stockCountKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return stockCountsService.getOne(id);
    },
    component: StockCountSheet,
    auto: true,
  },
  /** Starts a count: the server snapshots the warehouse into lines. */
  createStockCount: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.CREATE),
    mutate: (body: unknown) =>
      stockCountsService.create(body as TCreateStockCountData),
    component: StockCountFormModal,
    auto: true,
    onSuccess,
  },
  /** Saves what has been counted so far — run from the count sheet. */
  updateStockCount: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.UPDATE),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateStockCountData;
      return stockCountsService.update(id, body);
    },
    auto: false,
    onSuccess,
  },
  /** A product found on the shelf that was not on the sheet. */
  addStockCountItem: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.UPDATE),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TAddStockCountItemData;
      return stockCountsService.addItem(id, body);
    },
    auto: false,
    onSuccess,
  },
  /**
   * Closes the count and corrects stock by the differences — through a stock
   * adjustment, which above the approval limit waits for approval. The
   * server's message says which happened.
   */
  postStockCount: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.POST),
    mutate: (vars: unknown) =>
      stockCountsService.postDocument((vars as { id: string }).id),
    confirm: {
      title: () => opT("stockCounts.post.title"),
      description: () => opT("stockCounts.post.description"),
      confirmLabel: () => opT("stockCounts.post.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: (result: unknown, vars: unknown, ops: OpsBag) => {
      const posted = result as TPostStockCountResponse | null;
      if (posted?.awaitingApproval) notify.info(posted.message);
      else if (posted?.message) notify.success(posted.message);
      onSuccess(result, vars, ops);
      invalidateQueriesKey(productKeys.all);
      invalidateQueriesKey(inventoryMovementKeys.all);
      invalidateQueriesKey(stockAdjustmentKeys.all);
    },
  },
  /** Abandons an open count — opened with it, to ask for the reason. */
  cancelStockCount: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.CANCEL),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TCancelStockCountData;
      return stockCountsService.cancel(id, body);
    },
    component: CancelStockCountModal,
    auto: true,
    onSuccess,
  },
  deleteStockCount: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.DELETE),
    mutate: (vars: unknown) =>
      stockCountsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
