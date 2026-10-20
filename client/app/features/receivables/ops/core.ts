import { EPermissionAction, EResource } from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { receivablesService } from "../api";
import { receivableKeys } from "../query-keys";
import { ReceivablesAgingList } from "../list/receivables-aging-list";
import { ClientLedgerModal } from "../view/client-ledger-modal";

/** A filled-in text param, or nothing. */
const dateOnly = (value: unknown) =>
  typeof value === "string" && value ? value : undefined;

/** Both ops only read — the figures come from the invoices. */
export const receivableOpsCore = {
  getReceivablesAging: {
    kind: "query" as const,
    permission: {
      resource: EResource.RECEIVABLES,
      action: EPermissionAction.READ,
    },
    queryKey: receivableKeys.aging,
    invalidateKey: receivableKeys.all,
    initialParams: { page: 1 },
    fetch: (params: Record<string, unknown>) =>
      receivablesService.aging({
        currency: dateOnly(params.currency),
        search: dateOnly(params.search),
        companyId: dateOnly(params.companyId),
        page: Number(params.page ?? 1),
      }),
    component: ReceivablesAgingList,
    auto: false,
  },
  /**
   * One client's ledger — opened with the client's company, which is also
   * what it fetches for. Nothing is fetched while it is closed.
   */
  getClientLedger: {
    kind: "query" as const,
    permission: {
      resource: EResource.RECEIVABLES,
      action: EPermissionAction.READ,
    },
    initialParams: { companyId: "" },
    queryKey: receivableKeys.ledger,
    invalidateKey: receivableKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const companyId =
        typeof params.companyId === "string" ? params.companyId : "";
      if (!companyId) return Promise.resolve(null);
      return receivablesService.ledger(companyId, {
        from: dateOnly(params.from),
        to: dateOnly(params.to),
        currency: dateOnly(params.currency),
      });
    },
    component: ClientLedgerModal,
    auto: true,
  },
} satisfies Record<string, OpConfig>;
