import type {
  EInventoryReport,
  IInventoryReport,
  IInventoryReportInfo,
  TCreateReorderPurchaseOrdersData,
  TCreateReorderPurchaseOrdersResponse,
  TInventoryReportQuery,
} from "@payback-billing/contracts";
import { API_BASE_URL, BaseService, buildApiUrl } from "~/lib/api";

/**
 * One reports page's API. The stock and the sales reports are the same engine
 * on two paths — each with its own permission on the server.
 */
class ReportsService extends BaseService<IInventoryReport> {
  constructor(private readonly path: string) {
    super(path);
  }

  /** The reports the signed-in user may open. */
  list() {
    return this.getAll<IInventoryReportInfo>();
  }

  run(report: EInventoryReport, query: TInventoryReportQuery = {}) {
    return this.getSingle<IInventoryReport>(query, `/${report}`);
  }

  /** The Excel file — a link the browser opens itself. */
  excelUrl(report: EInventoryReport, query: TInventoryReportQuery = {}) {
    return `${API_BASE_URL}${buildApiUrl(this.path, {
      path: `/${report}/export`,
      query,
    })}`;
  }

  /** The page laid out for printing or saving as PDF. */
  printUrl(report: EInventoryReport, query: TInventoryReportQuery = {}) {
    return `${API_BASE_URL}${buildApiUrl(this.path, {
      path: `/${report}/print`,
      query,
    })}`;
  }

  /** A draft purchase order per supplier for the suggested products. */
  createReorderOrders(body: TCreateReorderPurchaseOrdersData) {
    return this.post<TCreateReorderPurchaseOrdersResponse>(
      // A sub-path with its own body, not the entity's create shape.
      body as never,
      undefined,
      "/reorder/purchase-orders",
    );
  }
}

export type TReportsService = ReportsService;

export const inventoryReportsService = new ReportsService("/inventory-reports");
export const salesReportsService = new ReportsService("/sales-reports");
export const staffReportsService = new ReportsService("/staff-reports");
