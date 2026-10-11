import type { IPaginatedResponse, IWarehouse } from "@payback-billing/contracts";
import { useMaybeOp, type OpsStore } from "~/ops";
import { WAREHOUSE_OPTIONS_OP } from "../ops/bundles";

/**
 * The warehouses a form on this page may choose from — read from the
 * `warehousePickerOps` bundle the page listed. Empty when the page did not
 * list it, or the user may not read warehouses.
 */
export function useWarehouseOptions(store: OpsStore): {
  warehouses: IWarehouse[];
  isPending: boolean;
} {
  const op = useMaybeOp(store, WAREHOUSE_OPTIONS_OP);
  if (op?.kind !== "query" || !op.allowed) {
    return { warehouses: [], isPending: false };
  }
  return {
    warehouses:
      (op.data as IPaginatedResponse<IWarehouse> | undefined)?.data ?? [],
    isPending: op.isPending,
  };
}
