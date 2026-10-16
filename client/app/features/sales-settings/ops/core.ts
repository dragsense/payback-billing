import {
  EPermissionAction,
  EResource,
  EUserLevels,
  type ISalesSettings,
  type TUpdateInvoiceSettingsData,
  type TUpdateSalesSettingsData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { invoiceSettingsService, salesSettingsService } from "../api";
import { SalesSettingsForm } from "../form/sales-settings-form";
import { salesSettingsKeys } from "../query-keys";

export function fetchSalesSettings(): Promise<ISalesSettings> {
  return salesSettingsService.getCurrent();
}

export const salesSettingsOpsCore = {
  getSalesSettings: {
    kind: "query" as const,
    fetch: fetchSalesSettings,
    queryKey: () => salesSettingsKeys.current(),
    invalidateKey: salesSettingsKeys.all,
    component: SalesSettingsForm,
    auto: false,
    queryOptions: { staleTime: 5 * 60_000, retry: false },
  },
  /** The business admin only — the server's `@MaxUserLevel(ADMIN)`. */
  updateSalesSettings: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SALES_SETTINGS,
      action: EPermissionAction.UPDATE,
    },
    allowedUserLevels: [
      EUserLevels.PLATFORM_OWNER,
      EUserLevels.SUPER_ADMIN,
      EUserLevels.ADMIN,
    ],
    mutate: (vars: unknown) =>
      salesSettingsService.update(vars as TUpdateSalesSettingsData),
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getSalesSettings");
      // `useSalesSettings()` reads this same key across the sales screens.
      invalidateQueriesKey(salesSettingsKeys.all);
    },
  },
  /** Saved on its own endpoint, read back with the sales settings. */
  updateInvoiceSettings: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.SALES_SETTINGS,
      action: EPermissionAction.UPDATE,
    },
    allowedUserLevels: [
      EUserLevels.PLATFORM_OWNER,
      EUserLevels.SUPER_ADMIN,
      EUserLevels.ADMIN,
    ],
    mutate: (vars: unknown) =>
      invoiceSettingsService.update(vars as TUpdateInvoiceSettingsData),
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getSalesSettings");
      invalidateQueriesKey(salesSettingsKeys.all);
    },
  },
} satisfies Record<string, OpConfig>;
