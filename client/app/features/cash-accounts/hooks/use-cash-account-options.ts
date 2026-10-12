import type { ICashAccount, IPaginatedResponse } from "@payback-billing/contracts";
import { useMaybeOp, type OpsStore } from "~/ops";
import { CASH_ACCOUNT_OPTIONS_OP } from "../ops/bundles";

type TOption = { value: string; label: string };

/**
 * The cash and bank accounts a receipt or a payment may name — read from the
 * `cashAccountPickerOps` bundle the page listed. `forCurrency` narrows them
 * to the document's own currency: an account only takes its own. `search`
 * loads them, and narrows them on the server as the picker is typed in.
 */
export function useCashAccountOptions(store: OpsStore): {
  forCurrency: (currency: string | null | undefined) => TOption[];
  search: (text: string) => void;
} {
  const op = useMaybeOp(store, CASH_ACCOUNT_OPTIONS_OP);
  if (op?.kind !== "query" || !op.allowed) {
    return { forCurrency: () => [], search: () => {} };
  }
  const accounts =
    (op.data as IPaginatedResponse<ICashAccount> | undefined)?.data ?? [];
  return {
    forCurrency: (currency) =>
      accounts
        .filter((account) => !currency || account.currency === currency)
        .map((account) => ({
          value: account.id,
          label: account.bankName
            ? `${account.name} · ${account.bankName}`
            : account.name,
        })),
    search: (text) => op.setParams({ search: text }),
  };
}
