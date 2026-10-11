import { createOps, pickOps } from "~/ops";
import { warehousePickerOps } from "~/features/warehouses/ops/bundles";
import { productOpsCore } from "./core";

export const productsListOps = createOps({
  id: "products-list",
  scope: "page",
  ops: [
    pickOps(productOpsCore, [
      "listProducts",
      "createProduct",
      "updateProduct",
      "adjustProductStock",
      "deleteProduct",
      "restoreProduct",
    ]),
    // The product form's default-warehouse picker.
    warehousePickerOps(),
  ],
});
