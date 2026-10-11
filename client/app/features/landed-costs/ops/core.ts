import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TCancelLandedCostData,
  type TCreateLandedCostData,
  type TUpdateLandedCostData,
} from "@payback-billing/contracts";
import { Ban, CircleCheck, FilePen, Ship } from "lucide-react";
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
import { landedCostsService } from "../api";
import { landedCostKeys } from "../query-keys";
import { CancelLandedCostModal } from "../form/cancel-landed-cost-modal";
import { LandedCostFormModal } from "../form/landed-cost-form-modal";
import { LandedCostList } from "../list/landed-cost-list";
import { LandedCostView } from "../view/landed-cost-view";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listLandedCosts");
  invalidateQueriesKey(landedCostKeys.all);
};

/** Posting and cancelling change what stock cost, so cost figures are stale too. */
const onCostChanged = (result: unknown, vars: unknown, ops: OpsBag) => {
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
  resource: EResource.LANDED_COSTS,
  action,
});

export const landedCostOpsCore = {
  listLandedCosts: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { page: 1, limit: 20 },
    queryKey: landedCostKeys.list,
    invalidateKey: landedCostKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      landedCostsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        landedCostsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.landedCosts", icon: Ship },
        { key: "draft", label: "listStats.draft", icon: FilePen },
        { key: "posted", label: "listStats.posted", icon: CircleCheck },
        { key: "cancelled", label: "listStats.cancelled", icon: Ban },
      ],
    },
    component: LandedCostList,
    auto: false,
  },
  /**
   * One document with its charges. Opened to view it; the edit form reads
   * the same op for the charges the list rows do not carry.
   */
  getLandedCost: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    initialParams: { id: "" },
    queryKey: (params: Record<string, unknown>) =>
      landedCostKeys.detail(String(params.id ?? "")),
    invalidateKey: landedCostKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const id = typeof params.id === "string" ? params.id : "";
      if (!id) return Promise.resolve(null);
      return landedCostsService.getOne(id);
    },
    component: LandedCostView,
    auto: true,
  },
  /** The receipts and bills charges can be put on — the form's picker. */
  listLandedCostTargets: {
    kind: "query" as const,
    permission: permission(EPermissionAction.READ),
    queryKey: () => [...landedCostKeys.all, "targets"] as const,
    invalidateKey: landedCostKeys.all,
    fetch: () => landedCostsService.targets(),
    auto: false,
  },
  createLandedCost: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.CREATE),
    mutate: (body: unknown) =>
      landedCostsService.create(body as TCreateLandedCostData),
    component: LandedCostFormModal,
    auto: true,
    onSuccess,
  },
  updateLandedCost: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.UPDATE),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateLandedCostData;
      return landedCostsService.update(id, body);
    },
    component: LandedCostFormModal,
    auto: true,
    onSuccess,
  },
  /** Its own grant (`landed_costs:post`) — saving a draft changes no cost. */
  postLandedCost: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.POST),
    mutate: (vars: unknown) =>
      landedCostsService.postDocument((vars as { id: string }).id),
    confirm: {
      title: () => opT("landedCosts.post.title"),
      description: () => opT("landedCosts.post.description"),
      confirmLabel: () => opT("landedCosts.post.confirm"),
      tone: "default" as const,
    },
    auto: false,
    onSuccess: onCostChanged,
  },
  /** Takes the charges off again — opened with it, to ask for the reason. */
  cancelLandedCost: {
    kind: "mutation" as const,
    permission: permission(EPermissionExtraAction.CANCEL),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TCancelLandedCostData;
      return landedCostsService.cancel(id, body);
    },
    component: CancelLandedCostModal,
    auto: true,
    onSuccess: onCostChanged,
  },
  deleteLandedCost: {
    kind: "mutation" as const,
    permission: permission(EPermissionAction.DELETE),
    mutate: (vars: unknown) =>
      landedCostsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
