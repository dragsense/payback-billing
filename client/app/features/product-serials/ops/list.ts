import { createOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { warehousePickerOps } from "~/features/warehouses/ops/bundles";
import { productSerialOpsCore } from "./core";

export const productSerialsListOps = createOps({
  id: "product-serials-list",
  scope: "page",
  // The list's filters: which product, which warehouse.
  ops: [productSerialOpsCore, productPickerOps(), warehousePickerOps()],
});
