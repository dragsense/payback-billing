import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TCancelGoodsReceiptData,
  type TCreateGoodsReceiptData,
  type TUpdateGoodsReceiptData,
} from "@payback-billing/contracts";
import { Ban, CircleCheck, FilePen, PackageOpen } from "lucide-react";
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
import { goodsReceiptsService } from "../api";
import { goodsReceiptKeys } from "../query-keys";
import { CancelGoodsReceiptModal } from "../form/cancel-goods-receipt-modal";
import { GoodsReceiptFormModal } from "../form/goods-receipt-form-modal";
import { GoodsReceiptList } from "../list/goods-receipt-list";
import { GoodsReceiptView } from "../view/goods-receipt-view";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listGoodsReceipts");
  invalidateQueriesKey(goodsReceiptKeys.all);
};

/** Posting and cancelling move stock, so stock figures are stale too. */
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
  ...pickDefined(params, ["status", "supplierId"]),
});

export const goodsReceiptOpsCore = {
  listGoodsReceipts: {
    kind: "query" as const,
    permission: {
      resource: EResource.GOODS_RECEIPTS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: goodsReceiptKeys.list,
    invalidateKey: goodsReceiptKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      goodsReceiptsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        goodsReceiptsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.goodsReceipts", icon: PackageOpen },
        { key: "draft", label: "listStats.draft", icon: FilePen },
        { key: "posted", label: "listStats.posted", icon: CircleCheck },
        { key: "cancelled", label: "listStats.cancelled", icon: Ban },
      ],
    },
    component: GoodsReceiptList,
    auto: false,
  },
  /**
   * One receipt with its items. Opened to view it; the edit form reads the
   * same op for the items the list rows do not carry.
   */
  getGoodsReceipt: {
    kind: "query" as const,
    permission: {
      resource: EResource.GOODS_RECEIPTS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      goodsReceiptKeys.detail(String(params.id ?? "")),
    invalidateKey: goodsReceiptKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return goodsReceiptsService.getOne(id);
    },
    component: GoodsReceiptView,
    auto: true,
  },
  /**
   * A supplier's received lines still waiting for an invoice — no UI of its
   * own; the purchase invoice form reads it. See `pendingReceiptItemsOps`.
   */
  listPendingGoodsReceiptItems: {
    kind: "query" as const,
    permission: {
      resource: EResource.GOODS_RECEIPTS,
      action: EPermissionAction.READ,
    },
    initialParams: { supplierId: "" },
    queryKey: (params: Record<string, unknown>) =>
      goodsReceiptKeys.pending(String(params.supplierId ?? "")),
    invalidateKey: goodsReceiptKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const supplierId =
        typeof params.supplierId === "string" ? params.supplierId : "";
      if (!supplierId) return Promise.resolve([]);
      return goodsReceiptsService.pendingItems(supplierId);
    },
    auto: false,
  },
  createGoodsReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.GOODS_RECEIPTS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      goodsReceiptsService.create(body as TCreateGoodsReceiptData),
    component: GoodsReceiptFormModal,
    auto: true,
    onSuccess,
  },
  updateGoodsReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.GOODS_RECEIPTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateGoodsReceiptData;
      return goodsReceiptsService.update(id, body);
    },
    component: GoodsReceiptFormModal,
    auto: true,
    onSuccess,
  },
  /** Its own grant (`goods_receipts:post`) — saving a draft moves nothing. */
  postGoodsReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.GOODS_RECEIPTS,
      action: EPermissionExtraAction.POST,
    },
    mutate: (vars: unknown) =>
      goodsReceiptsService.postDocument((vars as { id: string }).id),
    confirm: {
      title: () => opT("goodsReceipts.post.title"),
      description: () => opT("goodsReceipts.post.description"),
      confirmLabel: () => opT("goodsReceipts.post.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: onStockMoved,
  },
  /** Reverses a posted receipt — opened with it, to ask for the reason. */
  cancelGoodsReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.GOODS_RECEIPTS,
      action: EPermissionExtraAction.CANCEL,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TCancelGoodsReceiptData;
      return goodsReceiptsService.cancel(id, body);
    },
    component: CancelGoodsReceiptModal,
    auto: true,
    onSuccess: onStockMoved,
  },
  deleteGoodsReceipt: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.GOODS_RECEIPTS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      goodsReceiptsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
