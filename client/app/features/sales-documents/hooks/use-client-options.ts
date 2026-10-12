import { useMemo } from "react";
import {
  ECompanyType,
  type ICompany,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMaybeOp, type OpsStore } from "~/ops";
import { CLIENT_OPTIONS_OP } from "../ops/bundles";

/** How a client is named in a picker and a list. */
export const clientName = (
  company: { companyName?: string | null; ntn?: string | null; id: string },
): string => company.companyName || company.ntn || company.id;

/**
 * The clients a form on this page may choose from — read from the
 * `clientPickerOps` bundle the page listed. A client is the company their
 * invoices are addressed to, so only buyer companies are offered. `search`
 * narrows them on the server, for a list longer than one page of options.
 */
export function useClientOptions(store: OpsStore): {
  clients: ICompany[];
  options: { value: string; label: string }[];
  isPending: boolean;
  search: (text: string) => void;
} {
  const op = useMaybeOp(store, CLIENT_OPTIONS_OP);
  const usable = op?.kind === "query" && op.allowed;
  const data = usable
    ? (op.data as IPaginatedResponse<ICompany> | undefined)?.data
    : undefined;
  const clients = useMemo(
    () => (data ?? []).filter((company) => company.type !== ECompanyType.SELLER),
    [data],
  );
  const options = useMemo(
    () =>
      clients.map((company) => ({
        value: company.id,
        label: clientName(company),
      })),
    [clients],
  );
  if (!usable) {
    return { clients: [], options: [], isPending: false, search: () => {} };
  }
  return {
    clients,
    options,
    isPending: op.isPending,
    search: (text) => op.setParams({ page: 1, limit: 100, search: text }),
  };
}
