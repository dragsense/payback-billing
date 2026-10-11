import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TCancelOpeningStockData,
  type TCreateOpeningStockData,
  type TUpdateOpeningStockData,
} from "@payback-billing/contracts";
import { Ban, Boxes, CircleCheck, FilePen } from "lucide-react";
import { pickDefined } from "~/lib/api";
import { opT } from "~/locales";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { productKeys } from "~/features/products/query-keys";
import { openingStocksService } from "../api";
import { openingStockKeys } from "../query-keys";
import { CancelOpeningStockModal } from "../form/cancel-opening-stock-modal";
import { OpeningStockFormModal } from "../form/opening-stock-form-modal";
import { OpeningStockList } from "../list/opening-stock-list";
import { OpeningStockView } from "../view/opening-stock-view";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listOpeningStocks");
  invalidateQueriesKey(openingStockKeys.all);
};

/** Posting and cancelling move stock, so product figures are stale too. */
const onStockMoved = (result: unknown, vars: unknown, ops: OpsBag) => {
  onSuccess(result, vars, ops);
  invalidateQueriesKey(productKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, ["status"]),
});

export const openingStockOpsCore = {
  listOpeningStocks: {
    kind: "query" as const,
    permission: {
      resource: EResource.OPENING_STOCKS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: openingStockKeys.list,
    invalidateKey: openingStockKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      openingStocksService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        openingStocksService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.openingStocks", icon: Boxes },
        { key: "draft", label: "listStats.draft", icon: FilePen },
        { key: "posted", label: "listStats.posted", icon: CircleCheck },
        { key: "cancelled", label: "listStats.cancelled", icon: Ban },
      ],
    },
    component: OpeningStockList,
    auto: false,
  },
  /**
   * One document with its items. Opened to view it; the edit form reads the
   * same op for the items the list rows do not carry.
   */
  getOpeningStock: {
    kind: "query" as const,
    permission: {
      resource: EResource.OPENING_STOCKS,
      action: EPermissionAction.READ,
    },
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      openingStockKeys.detail(String(params.id ?? "")),
    invalidateKey: openingStockKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return openingStocksService.getOne(id);
    },
    component: OpeningStockView,
    auto: true,
  },
  createOpeningStock: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.OPENING_STOCKS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      openingStocksService.create(body as TCreateOpeningStockData),
    component: OpeningStockFormModal,
    auto: true,
    onSuccess,
  },
  updateOpeningStock: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.OPENING_STOCKS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateOpeningStockData;
      return openingStocksService.update(id, body);
    },
    component: OpeningStockFormModal,
    auto: true,
    onSuccess,
  },
  /** Its own grant (`opening_stocks:post`) — saving a draft moves nothing. */
  postOpeningStock: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.OPENING_STOCKS,
      action: EPermissionExtraAction.POST,
    },
    mutate: (vars: unknown) =>
      openingStocksService.postDocument((vars as { id: string }).id),
    confirm: {
      title: () => opT("openingStocks.post.title"),
      description: () => opT("openingStocks.post.description"),
      confirmLabel: () => opT("openingStocks.post.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: onStockMoved,
  },
  /** Reverses a posted document — opened with it, to ask for the reason. */
  cancelOpeningStock: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.OPENING_STOCKS,
      action: EPermissionExtraAction.CANCEL,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TCancelOpeningStockData;
      return openingStocksService.cancel(id, body);
    },
    component: CancelOpeningStockModal,
    auto: true,
    onSuccess: onStockMoved,
  },
  deleteOpeningStock: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.OPENING_STOCKS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      openingStocksService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
