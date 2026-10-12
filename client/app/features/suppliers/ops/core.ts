import {
  EPermissionAction,
  EBackupType,
  EDataImportType,
  EResource,
  ESupplierStatus,
  type TCreateSupplierData,
  type TCreateSupplierProductData,
  type TUpdateSupplierData,
} from "@payback-billing/contracts";
import { BadgeCheck, Ban, CircleCheck, Truck } from "lucide-react";
import { backupOp } from "~/features/backups/ops/core";
import { dataImportOp } from "~/features/data-imports/ops/core";
import { pickDefined } from "~/lib/api";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { suppliersService } from "../api";
import { supplierKeys } from "../query-keys";
import { SupplierFormModal } from "../form/supplier-form-modal";
import { SupplierProductsModal } from "../form/supplier-products-modal";
import { SupplierList } from "../list/supplier-list";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listSuppliers");
  invalidateQueriesKey(supplierKeys.lists());
};

const onLinksChanged = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listSupplierProducts");
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  deleted: params.deleted === true || undefined,
  ...pickDefined(params, ["type", "status"]),
});

export const supplierOpsCore = {
  listSuppliers: {
    kind: "query" as const,
    permission: {
      resource: EResource.SUPPLIERS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: supplierKeys.list,
    invalidateKey: supplierKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      suppliersService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        suppliersService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.suppliers", icon: Truck },
        { key: "active", label: "listStats.active", icon: CircleCheck },
        { key: "blocked", label: "listStats.blocked", icon: Ban },
        { key: "registered", label: "listStats.registered", icon: BadgeCheck },
      ],
    },
    component: SupplierList,
    auto: false,
  },
  /**
   * Active suppliers, for a picker in another module's form — no UI of its
   * own. See `supplierPickerOps`.
   */
  listSupplierOptions: {
    kind: "query" as const,
    permission: {
      resource: EResource.SUPPLIERS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 100 },
    queryKey: supplierKeys.options,
    invalidateKey: supplierKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      suppliersService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 100),
        search: typeof params.search === "string" ? params.search : undefined,
        status: ESupplierStatus.ACTIVE,
      }),
    auto: false,
  },
  /** Suppliers from a sheet — upload, map the columns, run. */
  /** Every record as a sheet the import reads back. */
  backupSuppliers: backupOp({
    type: EBackupType.SUPPLIERS,
    resource: EResource.SUPPLIERS,
  }),
  importSuppliers: dataImportOp({
    type: EDataImportType.SUPPLIERS,
    resource: EResource.SUPPLIERS,
    invalidate: supplierKeys.all,
  }),
  createSupplier: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIERS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      suppliersService.create(body as TCreateSupplierData),
    component: SupplierFormModal,
    auto: true,
    onSuccess,
  },
  updateSupplier: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIERS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateSupplierData;
      return suppliersService.update(id, body);
    },
    component: SupplierFormModal,
    auto: true,
    onSuccess,
  },
  deleteSupplier: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIERS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) =>
      suppliersService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
  restoreSupplier: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIERS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      suppliersService.restore((vars as { id: string }).id),
    auto: false,
    onSuccess,
  },
  /**
   * The products linked to one supplier — opened with the supplier, which is
   * also what it fetches for. Nothing is fetched while it is closed.
   */
  listSupplierProducts: {
    kind: "query" as const,
    permission: {
      resource: EResource.SUPPLIERS,
      action: EPermissionAction.READ,
    },
    initialParams: { supplierId: "" },
    queryKey: (params: Record<string, unknown>) =>
      supplierKeys.products(String(params.supplierId ?? "")),
    invalidateKey: supplierKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const supplierId =
        typeof params.supplierId === "string" ? params.supplierId : "";
      if (!supplierId) return Promise.resolve(null);
      return suppliersService.listProducts(supplierId);
    },
    component: SupplierProductsModal,
    auto: true,
  },
  /** Linking a product is editing the supplier, on the server as here. */
  linkSupplierProduct: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIERS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { supplierId, ...body } = vars as {
        supplierId: string;
      } & TCreateSupplierProductData;
      return suppliersService.addProduct(supplierId, body);
    },
    auto: false,
    onSuccess: onLinksChanged,
  },
  unlinkSupplierProduct: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SUPPLIERS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { supplierId, id } = vars as { supplierId: string; id: string };
      return suppliersService.removeProduct(supplierId, id);
    },
    auto: false,
    onSuccess: onLinksChanged,
  },
} satisfies Record<string, OpConfig>;
