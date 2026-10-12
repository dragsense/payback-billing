import {
  EBackupType,
  EDataImportType,
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TAdjustProductStockData,
  type TCreateProductData,
  type TUpdateProductData,
} from "@payback-billing/contracts";
import { CircleCheck, CircleOff, Package, PackageMinus } from "lucide-react";
import { backupOp } from "~/features/backups/ops/core";
import { dataImportOp } from "~/features/data-imports/ops/core";
import { pickDefined } from "~/lib/api";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { productsService } from "../api";
import { productKeys } from "../query-keys";
import { AdjustStockModal } from "../form/adjust-stock-modal";
import { ProductFormModal } from "../form/product-form-modal";
import { ProductList } from "../list/product-list";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listProducts");
  invalidateQueriesKey(productKeys.lists());
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  deleted: params.deleted === true || undefined,
  isActive: params.isActive === true || undefined,
  lowStock: params.lowStock === true || undefined,
  ...pickDefined(params, ["priceMin", "priceMax"]),
});

export const productOpsCore = {
  listProducts: {
    kind: "query" as const,
    permission: {
      resource: EResource.PRODUCTS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: productKeys.list,
    invalidateKey: productKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      productsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        productsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.products", icon: Package },
        { key: "active", label: "listStats.active", icon: CircleCheck },
        { key: "inactive", label: "listStats.inactive", icon: CircleOff },
        { key: "lowStock", label: "listStats.lowStock", icon: PackageMinus },
      ],
    },
    component: ProductList,
    auto: false,
  },
  /**
   * Active products with their units, for a picker in another module's form —
   * no UI of its own. See `productPickerOps`.
   */
  listProductOptions: {
    kind: "query" as const,
    permission: {
      resource: EResource.PRODUCTS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 100 },
    queryKey: productKeys.options,
    invalidateKey: productKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      productsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 100),
        search: typeof params.search === "string" ? params.search : undefined,
        isActive: true,
      }),
    auto: false,
  },
  createProduct: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PRODUCTS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      productsService.create(body as TCreateProductData),
    component: ProductFormModal,
    auto: true,
    onSuccess,
  },
  updateProduct: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PRODUCTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateProductData;
      return productsService.update(id, body);
    },
    component: ProductFormModal,
    auto: true,
    onSuccess,
  },
  adjustProductStock: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PRODUCTS,
      action: EPermissionExtraAction.ADJUST_STOCK,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TAdjustProductStockData;
      return productsService.adjustStock(id, body);
    },
    component: AdjustStockModal,
    auto: true,
    onSuccess,
  },
  deleteProduct: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PRODUCTS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) => productsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
  restoreProduct: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PRODUCTS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => productsService.restore((vars as { id: string }).id),
    auto: false,
    onSuccess,
  },
  /** Products from a sheet — upload, map the columns, run. */
  /** Every record as a sheet the import reads back. */
  backupProducts: backupOp({
    type: EBackupType.PRODUCTS,
    resource: EResource.PRODUCTS,
  }),
  importProducts: dataImportOp({
    type: EDataImportType.PRODUCTS,
    resource: EResource.PRODUCTS,
    invalidate: productKeys.all,
  }),
} satisfies Record<string, OpConfig>;
