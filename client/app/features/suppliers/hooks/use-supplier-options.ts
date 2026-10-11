import type { IPaginatedResponse, ISupplier } from "@payback-billing/contracts";
import { useMaybeOp, type OpsStore } from "~/ops";
import { SUPPLIER_OPTIONS_OP } from "../ops/bundles";

/**
 * The suppliers a form on this page may choose from — read from the
 * `supplierPickerOps` bundle the page listed. `search` narrows them on the
 * server, for a supplier list longer than one page of options.
 */
export function useSupplierOptions(store: OpsStore): {
  suppliers: ISupplier[];
  isPending: boolean;
  search: (text: string) => void;
} {
  const op = useMaybeOp(store, SUPPLIER_OPTIONS_OP);
  if (op?.kind !== "query" || !op.allowed) {
    return { suppliers: [], isPending: false, search: () => {} };
  }
  return {
    suppliers:
      (op.data as IPaginatedResponse<ISupplier> | undefined)?.data ?? [],
    isPending: op.isPending,
    search: (text) => op.setParams({ page: 1, limit: 100, search: text }),
  };
}
