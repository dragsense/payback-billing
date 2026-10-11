import {
  EPermissionAction,
  EResource,
  type TUpdateProductSerialData,
} from "@payback-billing/contracts";
import { Barcode, CircleCheck, PackageX, ShoppingBag } from "lucide-react";
import { pickDefined } from "~/lib/api";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { productSerialsService } from "../api";
import { productSerialKeys } from "../query-keys";
import { ProductSerialList } from "../list/product-serial-list";

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, ["status", "productId", "warehouseId"]),
});

export const productSerialOpsCore = {
  listProductSerials: {
    kind: "query" as const,
    permission: {
      resource: EResource.PRODUCT_SERIALS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 20 },
    queryKey: productSerialKeys.list,
    invalidateKey: productSerialKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      productSerialsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        productSerialsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.productSerials", icon: Barcode },
        { key: "inStock", label: "listStats.inStock", icon: CircleCheck },
        { key: "sold", label: "listStats.sold", icon: ShoppingBag },
        { key: "damaged", label: "listStats.damaged", icon: PackageX },
      ],
    },
    component: ProductSerialList,
    auto: false,
  },
  /** Marks a unit damaged, or back in stock after it was. */
  updateProductSerial: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PRODUCT_SERIALS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { id, ...body } = vars as { id: string } & TUpdateProductSerialData;
      return productSerialsService.update(id, body);
    },
    confirm: true,
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "listProductSerials");
      invalidateQueriesKey(productSerialKeys.all);
    },
  },
} satisfies Record<string, OpConfig>;
