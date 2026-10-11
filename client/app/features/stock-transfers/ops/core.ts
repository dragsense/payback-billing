import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TCancelStockTransferData,
  type TCreateStockTransferData,
  type TUpdateStockTransferData,
} from "@payback-billing/contracts";
import { ArrowLeftRight, FilePen, PackageCheck, Truck } from "lucide-react";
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
import { stockTransfersService } from "../api";
import { stockTransferKeys } from "../query-keys";
import { CancelStockTransferModal } from "../form/cancel-stock-transfer-modal";
import { StockTransferFormModal } from "../form/stock-transfer-form-modal";
import { StockTransferList } from "../list/stock-transfer-list";
import { StockTransferView } from "../view/stock-transfer-view";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listStockTransfers");
  invalidateQueriesKey(stockTransferKeys.all);
};

/** Dispatching, receiving and cancelling move stock, so stock figures are stale too. */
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
  ...pickDefined(params, ["status"]),
});

const permission = (action: EPermissionAction | EPermissionExtraAction) => ({
  resource: EResource.STOCK_TRANSFERS,
  action,
});

export const stockTransferOpsCore = {
  listStockTransfers: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { page: 1, limit: 20 },
    queryKey: stockTransferKeys.list,
    invalidateKey: stockTransferKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      stockTransfersService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        stockTransfersService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.stockTransfers", icon: ArrowLeftRight },
        { key: "draft", label: "listStats.draft", icon: FilePen },
        { key: "inTransit", label: "listStats.inTransit", icon: Truck },
        { key: "received", label: "listStats.received", icon: PackageCheck },
      ],
    },
    component: StockTransferList,
    auto: false,
  },
  /**
   * One transfer with its items. Opened to view it; the edit form reads the
   * same op for the items the list rows do not carry.
   */
  getStockTransfer: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      stockTransferKeys.detail(String(params.id ?? "")),
    invalidateKey: stockTransferKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return stockTransfersService.getOne(id);
    },
    component: StockTransferView,
    auto: true,
  },
  createStockTransfer: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.CREATE),
    mutate: (body: unknown) =>
      stockTransfersService.create(body as TCreateStockTransferData),
    component: StockTransferFormModal,
    auto: true,
    onSuccess,
  },
  updateStockTransfer: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.UPDATE),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateStockTransferData;
      return stockTransfersService.update(id, body);
    },
    component: StockTransferFormModal,
    auto: true,
    onSuccess,
  },
  /** Out of one warehouse and into the other in one step. */
  completeStockTransfer: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.POST),
    mutate: (vars: unknown) =>
      stockTransfersService.dispatch((vars as { id: string }).id, false),
    confirm: {
      title: () => opT("stockTransfers.complete.title"),
      description: () => opT("stockTransfers.complete.description"),
      confirmLabel: () => opT("stockTransfers.complete.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: onStockMoved,
  },
  /** Out of the source only — the goods are in transit until received. */
  dispatchStockTransfer: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.POST),
    mutate: (vars: unknown) =>
      stockTransfersService.dispatch((vars as { id: string }).id, true),
    confirm: {
      title: () => opT("stockTransfers.dispatch.title"),
      description: () => opT("stockTransfers.dispatch.description"),
      confirmLabel: () => opT("stockTransfers.dispatch.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: onStockMoved,
  },
  /** Its own grant — the person at the destination need not be the sender. */
  receiveStockTransfer: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.RECEIVE),
    mutate: (vars: unknown) =>
      stockTransfersService.receive((vars as { id: string }).id),
    confirm: {
      title: () => opT("stockTransfers.receive.title"),
      description: () => opT("stockTransfers.receive.description"),
      confirmLabel: () => opT("stockTransfers.receive.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: onStockMoved,
  },
  /** Reverses a transfer — opened with it, to ask for the reason. */
  cancelStockTransfer: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.CANCEL),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TCancelStockTransferData;
      return stockTransfersService.cancel(id, body);
    },
    component: CancelStockTransferModal,
    auto: true,
    onSuccess: onStockMoved,
  },
  deleteStockTransfer: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.DELETE),
    mutate: (vars: unknown) =>
      stockTransfersService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
