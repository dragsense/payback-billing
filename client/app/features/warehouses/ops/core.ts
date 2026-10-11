import {
  EPermissionAction,
  EResource,
  type TCreateWarehouseData,
  type TCreateWarehouseLocationData,
  type TUpdateWarehouseData,
} from "@payback-billing/contracts";
import { CircleCheck, CircleOff, Warehouse } from "lucide-react";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { warehousesService } from "../api";
import { warehouseKeys } from "../query-keys";
import { WarehouseFormModal } from "../form/warehouse-form-modal";
import { WarehouseLocationsModal } from "../form/warehouse-locations-modal";
import { WarehouseList } from "../list/warehouse-list";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listWarehouses");
  invalidateQueriesKey(warehouseKeys.lists());
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  deleted: params.deleted === true || undefined,
  isActive: params.isActive === true || undefined,
});

export const warehouseOpsCore = {
  listWarehouses: {
    kind: "query" as const,
    permission: {
      resource: EResource.WAREHOUSES,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: warehouseKeys.list,
    invalidateKey: warehouseKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      warehousesService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        warehousesService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.warehouses", icon: Warehouse },
        { key: "active", label: "listStats.active", icon: CircleCheck },
        { key: "inactive", label: "listStats.inactive", icon: CircleOff },
      ],
    },
    component: WarehouseList,
    auto: false,
  },
  /**
   * Active warehouses with their racks, for a picker in another module's form
   * — no UI of its own. See `warehousePickerOps`.
   */
  listWarehouseOptions: {
    kind: "query" as const,
    permission: {
      resource: EResource.WAREHOUSES,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 100 },
    queryKey: warehouseKeys.options,
    invalidateKey: warehouseKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      warehousesService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 100),
        isActive: true,
      }),
    auto: false,
  },
  createWarehouse: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.WAREHOUSES,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      warehousesService.create(body as TCreateWarehouseData),
    component: WarehouseFormModal,
    auto: true,
    onSuccess,
  },
  updateWarehouse: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.WAREHOUSES,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateWarehouseData;
      return warehousesService.update(id, body);
    },
    component: WarehouseFormModal,
    auto: true,
    onSuccess,
  },
  deleteWarehouse: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.WAREHOUSES,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      warehousesService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
  restoreWarehouse: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.WAREHOUSES,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      warehousesService.restore((vars as { id: string }).id),
    auto: false,
    onSuccess,
  },
  /** Opened with the warehouse — its racks are edited as part of it. */
  createWarehouseLocation: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.WAREHOUSES,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { warehouseId, ...body } = vars as {
        warehouseId: string;
      } & TCreateWarehouseLocationData;
      return warehousesService.createLocation(warehouseId, body);
    },
    component: WarehouseLocationsModal,
    auto: true,
    onSuccess,
  },
  deleteWarehouseLocation: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.WAREHOUSES,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { warehouseId, id } = vars as { warehouseId: string; id: string };
      return warehousesService.removeLocation(warehouseId, id);
    },
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
