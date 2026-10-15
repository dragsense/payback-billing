import {
  EPermissionAction,
  EResource,
  type TCreateProductCategoryData,
  type TUpdateProductCategoryData,
} from "@payback-billing/contracts";
import { productKeys } from "~/features/products/query-keys";
import {
  invalidateQueriesKey,
  pickOps,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { productCategoriesService } from "../api";
import { productCategoryKeys } from "../query-keys";
import { ProductCategoryPickerField } from "../view/product-category-picker-field";

const PICKER_LIMIT = 50;

/** Both reads of the categories — the dialog's list and the form's picker. */
const refresh = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listProductCategories");
  refetchOp(ops, "pickProductCategory");
  invalidateQueriesKey(productCategoryKeys.lists());
};

const query = (params: Record<string, unknown>, limit: number) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? limit),
  search:
    typeof params.search === "string" && params.search
      ? params.search
      : undefined,
});

/** Categories are part of the catalogue: the products permission guards them. */
const may = (action: EPermissionAction) => ({
  resource: EResource.PRODUCTS,
  action,
});

export const productCategoryOpsCore = {
  /** The categories dialog's page of rows — no UI of its own. */
  listProductCategories: {
    kind: "query" as const,
    permission: may(EPermissionAction.READ),
    initialParams: { page: 1, limit: 10 },
    queryKey: productCategoryKeys.list,
    invalidateKey: productCategoryKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      productCategoriesService.list(query(params, 10)),
    auto: false,
  },
  /** The product form's category control. */
  pickProductCategory: {
    kind: "query" as const,
    permission: may(EPermissionAction.READ),
    initialParams: { page: 1, limit: PICKER_LIMIT },
    queryKey: productCategoryKeys.picker,
    invalidateKey: productCategoryKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      productCategoriesService.list(query(params, PICKER_LIMIT)),
    component: ProductCategoryPickerField,
    auto: false,
  },
  createProductCategory: {
    kind: "mutation" as const,
    permission: may(EPermissionAction.CREATE),
    mutate: (body: unknown) =>
      productCategoriesService.create(body as TCreateProductCategoryData),
    auto: false,
    onSuccess: refresh,
  },
  updateProductCategory: {
    kind: "mutation" as const,
    permission: may(EPermissionAction.UPDATE),
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateProductCategoryData;
      return productCategoriesService.update(id, body);
    },
    auto: false,
    onSuccess: (result: unknown, vars: unknown, ops: OpsBag) => {
      refresh(result, vars, ops);
      // Product rows include this relation, so refresh their displayed labels.
      refetchOp(ops, "listProducts");
      invalidateQueriesKey(productKeys.all);
    },
  },
  deleteProductCategory: {
    kind: "mutation" as const,
    permission: may(EPermissionAction.DELETE),
    mutate: (vars: unknown) =>
      productCategoriesService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: refresh,
  },
} satisfies Record<string, OpConfig>;

/**
 * Everything the products page needs for categories: the dialog's list and
 * row actions, and the picker the product form mounts.
 */
export const productCategoryOps = (): Record<string, OpConfig> =>
  pickOps(productCategoryOpsCore, [
    "listProductCategories",
    "pickProductCategory",
    "createProductCategory",
    "updateProductCategory",
    "deleteProductCategory",
  ]);
