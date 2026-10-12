import type {
  EInventoryReport,
  IInventoryReport,
  IInventoryReportInfo,
  IReportPartyOptions,
  TCreateReorderPurchaseOrdersData,
  TCreateReorderPurchaseOrdersResponse,
  TInventoryReportQuery,
  TRequestReportExportResponse,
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

  /** Who the reports can be narrowed to. Only the sales and staff pages have it. */
  partyOptions() {
    return this.getSingle<IReportPartyOptions>(undefined, "/options");
  }

  /** This page's path — also what keeps its cached answers apart. */
  get scope() {
    return this.path;
  }

  run(report: EInventoryReport, query: TInventoryReportQuery = {}) {
    return this.getSingle<IInventoryReport>(query, `/${report}`);
  }

  /**
   * Asks for the report as a file. The answer says whether to download it now
   * or — for a large one — that it is being prepared in the background.
   */
  requestExport(report: EInventoryReport, query: TInventoryReportQuery = {}) {
    return this.post<TRequestReportExportResponse>(
      // A sub-path with its own body, not the entity's create shape.
      query as never,
      undefined,
      `/${report}/exports`,
    );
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
