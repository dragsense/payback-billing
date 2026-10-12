import { createOps, pickOps } from "~/ops";
import { supplierLedgerOps } from "~/features/payables/ops/bundles";
import { productPickerOps } from "~/features/products/ops/bundles";
import { supplierOpsCore } from "./core";

export const suppliersListOps = createOps({
  id: "suppliers-list",
  scope: "page",
  ops: [
    pickOps(supplierOpsCore, [
      "listSuppliers",
      "createSupplier",
      "updateSupplier",
      "deleteSupplier",
      "restoreSupplier",
      "importSuppliers",
      "backupSuppliers",
      "listSupplierProducts",
      "linkSupplierProduct",
      "unlinkSupplierProduct",
    ]),
    // The "link product" picker in the supplier's products modal.
    productPickerOps(),
    // The "Ledger" button on each row.
    supplierLedgerOps(),
  ],
});
