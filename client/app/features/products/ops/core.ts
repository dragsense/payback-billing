import {
  EPermissionAction,
  EResource,
  type TAdjustProductStockData,
  type TCreateProductData,
  type TUpdateProductData,
} from "@payback-billing/contracts";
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
      productsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 20),
        search: typeof params.search === "string" ? params.search : undefined,
        deleted: params.deleted === true || undefined,
        isActive:
          typeof params.isActive === "boolean" ? params.isActive : undefined,
        lowStock:
          typeof params.lowStock === "boolean" ? params.lowStock : undefined,
      }),
    component: ProductList,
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
      action: EPermissionAction.UPDATE,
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
} satisfies Record<string, OpConfig>;
