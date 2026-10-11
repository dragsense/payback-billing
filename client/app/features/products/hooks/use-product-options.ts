import type { IPaginatedResponse, IProduct } from "@payback-billing/contracts";
import { useMaybeOp, type OpsStore } from "~/ops";
import { PRODUCT_OPTIONS_OP } from "../ops/bundles";

/**
 * The products a form on this page may choose from — read from the
 * `productPickerOps` bundle the page listed. `search` narrows them on the
 * server, for a catalogue longer than one page of options.
 */
export function useProductOptions(store: OpsStore): {
  products: IProduct[];
  isPending: boolean;
  search: (text: string) => void;
} {
  const op = useMaybeOp(store, PRODUCT_OPTIONS_OP);
  if (op?.kind !== "query" || !op.allowed) {
    return { products: [], isPending: false, search: () => {} };
  }
  return {
    products: (op.data as IPaginatedResponse<IProduct> | undefined)?.data ?? [],
    isPending: op.isPending,
    search: (text) => op.setParams({ page: 1, limit: 100, search: text }),
  };
}
