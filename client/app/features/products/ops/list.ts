import { createOps, pickOps } from "~/ops";
import { productCategoryOps } from "~/features/product-categories/ops/core";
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
      "importProducts",
      "backupProducts",
    ]),
    // The categories dialog, and the product form's category picker.
    productCategoryOps(),
  ],
});
