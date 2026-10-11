import { createOps, pickOps } from "~/ops";
import { warehouseOpsCore } from "./core";

export const warehousesListOps = createOps({
  id: "warehouses-list",
  scope: "page",
  ops: pickOps(warehouseOpsCore, [
    "listWarehouses",
    "createWarehouse",
    "updateWarehouse",
    "deleteWarehouse",
    "restoreWarehouse",
    "createWarehouseLocation",
    "deleteWarehouseLocation",
  ]),
});
