import { createOps } from "~/ops";
import { productOpsCore } from "./core";

export const productsListOps = createOps({
  id: "products-list",
  scope: "page",
  ops: productOpsCore,
});
