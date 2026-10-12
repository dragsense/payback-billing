import type { ComponentType } from "react";
import {
  EInventoryReport,
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type TCreateReorderPurchaseOrdersData,
  type TCreateReorderPurchaseOrdersResponse,
  type TInventoryReportQuery,
} from "@payback-billing/contracts";
import { notify } from "~/components/layout-ui/toast";
import { opT } from "~/locales";
import { type OpConfig, type QueryOpComponentProps } from "~/ops";
import {
  inventoryReportsService,
  salesReportsService,
  staffReportsService,
  type TReportsService,
} from "../api";
import {
  inventoryReportKeys,
  salesReportKeys,
  staffReportKeys,
  type reportKeys,
} from "../query-keys";
import {
  InventoryReportsView,
  SalesReportsView,
  StaffReportsView,
} from "../view/inventory-reports-view";

const text = (value: unknown) =>
  typeof value === "string" && value ? value : undefined;

/** Op params → the report's filters. Blank ones are left out. */
export const reportQuery = (
  params: Record<string, unknown>,
): TInventoryReportQuery => ({
  from: text(params.from),
  to: text(params.to),
  warehouseId: text(params.warehouseId),
  supplierId: text(params.supplierId),
  productId: text(params.productId),
  clientId: text(params.clientId),
  staffId: text(params.staffId),
  currency: text(params.currency),
  days: text(params.days) ? Number(params.days) : undefined,
});

export const isReport = (value: unknown): value is EInventoryReport =>
  Object.values(EInventoryReport).includes(value as EInventoryReport);

/**
 * The two ops every reports page has: which reports there are (and the page
 * that shows the chosen one), and one report for the filters in its params.
 */
function reportOps(options: {
  service: TReportsService;
  keys: ReturnType<typeof reportKeys>;
  permission: {
    resource: EResource;
    action: EPermissionAction | EPermissionExtraAction;
  };
  component: ComponentType<QueryOpComponentProps>;
}) {
  const { service, keys, permission, component } = options;
  return {
    listReports: {
      kind: "query" as const,
      permission,
      queryKey: keys.list,
      invalidateKey: keys.all,
      fetch: () => service.list(),
      component,
      auto: false,
    },
    /**
     * No UI of its own — the page above reads it. Nothing is fetched until a
     * report is chosen.
     */
    getReport: {
      kind: "query" as const,
      permission,
      initialParams: { report: "" },
      queryKey: keys.report,
      invalidateKey: keys.all,
      fetch: (params: Record<string, unknown>) => {
        if (!isReport(params.report)) return Promise.resolve(null);
        return service.run(params.report, reportQuery(params));
      },
      auto: false,
    },
  } satisfies Record<string, OpConfig>;
}

export const inventoryReportOpsCore = {
  ...reportOps({
    service: inventoryReportsService,
    keys: inventoryReportKeys,
    permission: {
      resource: EResource.INVENTORY_REPORTS,
      action: EPermissionAction.READ,
    },
    component: InventoryReportsView,
  }),
  /**
   * Draft purchase orders for what the reorder report suggests. It writes
   * orders, so it asks for the grant to create them.
   */
  createReorderPurchaseOrders: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.PURCHASE_ORDERS,
      action: EPermissionAction.CREATE,
    },
    mutate: (vars: unknown) =>
      inventoryReportsService.createReorderOrders(
        vars as TCreateReorderPurchaseOrdersData,
      ),
    confirm: {
      title: () => opT("inventoryReports.reorder.title"),
      description: () => opT("inventoryReports.reorder.description"),
      confirmLabel: () => opT("inventoryReports.reorder.confirm"),
      tone: "default" as const,
    },
    // The server says how many orders it raised — that is the message.
    toast: { success: false as const },
    auto: false,
    onSuccess: (result: unknown) => {
      const raised = result as TCreateReorderPurchaseOrdersResponse | null;
      if (!raised) return;
      if (raised.purchaseOrderIds.length > 0) notify.success(raised.message);
      else notify.info(raised.message);
    },
  },
} satisfies Record<string, OpConfig>;

/** Sales are read from the billings, so reading those is the grant. */
export const salesReportOpsCore = reportOps({
  service: salesReportsService,
  keys: salesReportKeys,
  permission: { resource: EResource.BILLINGS, action: EPermissionAction.READ },
  component: SalesReportsView,
});

/** Every staff report shows pay, so it takes the grant to see pay. */
export const staffReportOpsCore = reportOps({
  service: staffReportsService,
  keys: staffReportKeys,
  permission: {
    resource: EResource.STAFF,
    action: EPermissionExtraAction.VIEW_PAY,
  },
  component: StaffReportsView,
});
