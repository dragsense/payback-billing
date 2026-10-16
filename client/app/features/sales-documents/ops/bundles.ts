import { keepPreviousData } from "@tanstack/react-query";
import { EPermissionAction, EResource } from "@payback-billing/contracts";
import { pickOps, type OpConfig } from "~/ops";
// Direct core import — cores are pure, so reaching one through its deep path
// keeps feature barrels from importing each other.
import { companyOpsCore } from "~/features/company/ops/core";
import { salesInvoicesService } from "../api";

/** The op a form reads its client choices from. */
export const CLIENT_OPTIONS_OP = "listCompanies";

/** The op a form reads a client's unpaid invoices from. */
export const OUTSTANDING_BILLINGS_OP = "listOutstandingBillings";

/** The same invoices, ten at a time with a search box — for a receipt. */
export const OUTSTANDING_BILLINGS_PAGE_OP = "listOutstandingBillingsPage";
export const OUTSTANDING_PAGE_SIZE = 10;

/**
 * The client choices for a sales document's form — the companies invoices are
 * addressed to. Any page whose form picks a client lists this bundle.
 */
export const clientPickerOps = (): Record<string, OpConfig> =>
  pickOps(companyOpsCore, [CLIENT_OPTIONS_OP]);

/**
 * One client's unpaid invoices in one currency — what a receipt or a credit
 * note is set against. Fetches nothing until a client is chosen.
 */
export const outstandingBillingsOps = (): Record<string, OpConfig> => ({
  [OUTSTANDING_BILLINGS_OP]: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { companyId: "", currency: "" },
    queryKey: (params: Record<string, unknown>) =>
      ["billings", "outstanding", params] as const,
    invalidateKey: ["billings", "outstanding"] as const,
    fetch: (params: Record<string, unknown>) => {
      const companyId =
        typeof params.companyId === "string" ? params.companyId : "";
      if (!companyId) return Promise.resolve([]);
      return salesInvoicesService.outstanding({
        companyId,
        currency:
          typeof params.currency === "string" && params.currency
            ? params.currency
            : undefined,
      });
    },
    auto: false,
  },
  [OUTSTANDING_BILLINGS_PAGE_OP]: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: {
      companyId: "",
      currency: "",
      page: 1,
      limit: OUTSTANDING_PAGE_SIZE,
      search: "",
    },
    queryKey: (params: Record<string, unknown>) =>
      ["billings", "outstanding", "page", params] as const,
    invalidateKey: ["billings", "outstanding"] as const,
    fetch: (params: Record<string, unknown>) => {
      const companyId =
        typeof params.companyId === "string" ? params.companyId : "";
      if (!companyId) {
        return Promise.resolve({
          data: [],
          total: 0,
          page: 1,
          limit: OUTSTANDING_PAGE_SIZE,
          lastPage: 1,
          hasNextPage: false,
          hasPrevPage: false,
        });
      }
      return salesInvoicesService.outstandingPage({
        companyId,
        currency:
          typeof params.currency === "string" && params.currency
            ? params.currency
            : undefined,
        page: typeof params.page === "number" ? params.page : 1,
        limit: OUTSTANDING_PAGE_SIZE,
        search:
          typeof params.search === "string" && params.search
            ? params.search
            : undefined,
      });
    },
    auto: false,
    // The old page stays on screen while the next one loads.
    queryOptions: { placeholderData: keepPreviousData },
  },
});
