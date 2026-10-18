import { EPermissionAction, EResource } from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { payablesService } from "../api";
import { payableKeys } from "../query-keys";
import { PayablesAgingList } from "../list/payables-aging-list";
import { SupplierLedgerModal } from "../view/supplier-ledger-modal";

/** A filled-in text param, or nothing. */
const dateOnly = (value: unknown) =>
  typeof value === "string" && value ? value : undefined;

/** Both ops only read — the figures come from invoices and payments. */
export const payableOpsCore = {
  getPayablesAging: {
    kind: "query" as const,
    permission: {
      resource: EResource.PAYABLES,
      action: EPermissionAction.READ,
    },
    queryKey: payableKeys.aging,
    invalidateKey: payableKeys.all,
    initialParams: {},
    fetch: (params: Record<string, unknown>) =>
      payablesService.aging({ currency: dateOnly(params.currency) }),
    component: PayablesAgingList,
    auto: false,
  },
  /**
   * One supplier's ledger — opened with the supplier, which is also what it
   * fetches for. Nothing is fetched while it is closed. Also used from other
   * pages; see `supplierLedgerOps`.
   */
  getSupplierLedger: {
    kind: "query" as const,
    permission: {
      resource: EResource.PAYABLES,
      action: EPermissionAction.READ,
    },
    initialParams: { supplierId: "" },
    queryKey: payableKeys.ledger,
    invalidateKey: payableKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const supplierId =
        typeof params.supplierId === "string" ? params.supplierId : "";
      if (!supplierId) return Promise.resolve(null);
      return payablesService.ledger(supplierId, {
        from: dateOnly(params.from),
        to: dateOnly(params.to),
        currency: dateOnly(params.currency),
      });
    },
    component: SupplierLedgerModal,
    auto: true,
  },
} satisfies Record<string, OpConfig>;
