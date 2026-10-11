import { createOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { supplierPickerOps } from "~/features/suppliers/ops/bundles";
import { warehousePickerOps } from "~/features/warehouses/ops/bundles";
import {
  inventoryReportOpsCore,
  salesReportOpsCore,
  staffReportOpsCore,
} from "./core";

export const inventoryReportsPageOps = createOps({
  id: "inventory-reports-page",
  scope: "page",
  ops: [
    inventoryReportOpsCore,
    // What a report can be narrowed by.
    supplierPickerOps(),
    warehousePickerOps(),
    productPickerOps(),
  ],
});

export const salesReportsPageOps = createOps({
  id: "sales-reports-page",
  scope: "page",
  // A sales report is narrowed by date and, some of them, by product.
  ops: [salesReportOpsCore, productPickerOps()],
});

export const staffReportsPageOps = createOps({
  id: "staff-reports-page",
  scope: "page",
  ops: staffReportOpsCore,
});
