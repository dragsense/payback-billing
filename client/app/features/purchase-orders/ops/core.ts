import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TCancelPurchaseOrderData,
  type TCreatePurchaseOrderData,
  type TUpdatePurchaseOrderData,
} from "@payback-billing/contracts";
import { ClipboardList, FilePen, PackageCheck, Truck } from "lucide-react";
import { pickDefined } from "~/lib/api";
import { opT } from "~/locales";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { purchaseOrdersService } from "../api";
import { purchaseOrderKeys } from "../query-keys";
import { CancelPurchaseOrderModal } from "../form/cancel-purchase-order-modal";
import { PurchaseOrderFormModal } from "../form/purchase-order-form-modal";
import { PurchaseOrderList } from "../list/purchase-order-list";
import { PurchaseOrderView } from "../view/purchase-order-view";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listPurchaseOrders");
  invalidateQueriesKey(purchaseOrderKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, ["status", "supplierId", "orderDate"]),
});

const permission = (action: EPermissionAction | EPermissionExtraAction) => ({
  resource: EResource.PURCHASE_ORDERS,
  action,
});

export const purchaseOrderOpsCore = {
  listPurchaseOrders: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { page: 1, limit: 20 },
    queryKey: purchaseOrderKeys.list,
    invalidateKey: purchaseOrderKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      purchaseOrdersService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        purchaseOrdersService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.purchaseOrders", icon: ClipboardList },
        { key: "draft", label: "listStats.draft", icon: FilePen },
        { key: "open", label: "listStats.awaitingGoods", icon: Truck },
        { key: "received", label: "listStats.received", icon: PackageCheck },
      ],
    },
    component: PurchaseOrderList,
    auto: false,
  },
  /**
   * One order with its items. Opened to view it; the edit form reads the
   * same op for the items the list rows do not carry.
   */
  getPurchaseOrder: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      purchaseOrderKeys.detail(String(params.id ?? "")),
    invalidateKey: purchaseOrderKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return purchaseOrdersService.getOne(id);
    },
    component: PurchaseOrderView,
    auto: true,
  },
  /**
   * A supplier's ordered lines still to arrive — no UI of its own; the goods
   * receipt form reads it. See `pendingOrderItemsOps`.
   */
  listPendingPurchaseOrderItems: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { supplierId: "" },
    queryKey: (params: Record<string, unknown>) =>
      purchaseOrderKeys.pending(String(params.supplierId ?? "")),
    invalidateKey: purchaseOrderKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const supplierId =
        typeof params.supplierId === "string" ? params.supplierId : "";
      if (!supplierId) return Promise.resolve([]);
      return purchaseOrdersService.pendingItems(supplierId);
    },
    auto: false,
  },
  createPurchaseOrder: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.CREATE),
    mutate: (body: unknown) =>
      purchaseOrdersService.create(body as TCreatePurchaseOrderData),
    component: PurchaseOrderFormModal,
    auto: true,
    onSuccess,
  },
  updatePurchaseOrder: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.UPDATE),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdatePurchaseOrderData;
      return purchaseOrdersService.update(id, body);
    },
    component: PurchaseOrderFormModal,
    auto: true,
    onSuccess,
  },
  /**
   * Anyone who may edit an order may approve a small one; above the
   * business's approval limit the server also asks for `purchase_orders:approve`.
   */
  approvePurchaseOrder: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.UPDATE),
    mutate: (vars: unknown) =>
      purchaseOrdersService.approve((vars as { id: string }).id),
    confirm: {
      title: () => opT("purchaseOrders.approve.title"),
      description: () => opT("purchaseOrders.approve.description"),
      confirmLabel: () => opT("purchaseOrders.approve.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess,
  },
  /** Nothing more is coming on this order. */
  closePurchaseOrder: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.UPDATE),
    mutate: (vars: unknown) =>
      purchaseOrdersService.closeOrder((vars as { id: string }).id),
    confirm: {
      title: () => opT("purchaseOrders.close.title"),
      description: () => opT("purchaseOrders.close.description"),
      confirmLabel: () => opT("purchaseOrders.close.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess,
  },
  /** Opened with the order, to ask for the reason. */
  cancelPurchaseOrder: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.CANCEL),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TCancelPurchaseOrderData;
      return purchaseOrdersService.cancel(id, body);
    },
    component: CancelPurchaseOrderModal,
    auto: true,
    onSuccess,
  },
  deletePurchaseOrder: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.DELETE),
    mutate: (vars: unknown) =>
      purchaseOrdersService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
