import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import {
  EInventoryReport,
  EPermissionAction,
  EReportGroup,
  EResource,
  ESubscriptionFeatures,
  createReorderPurchaseOrdersSchema,
  inventoryReportQuerySchema,
  type IInventoryReport,
  type IInventoryReportInfo,
  type IReportExport,
  type TCreateReorderPurchaseOrdersData,
  type TCreateReorderPurchaseOrdersResponse,
  type TInventoryReportQuery,
  type TRequestReportExportResponse,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { SkipEncryption } from "../../common/security";
import { ZodValidationPipe } from "../../common/validation";
import { InventoryReportExportService } from "./inventory-report-export.service";
import { InventoryReportsService } from "./inventory-reports.service";
import {
  INLINE_EXPORT_ROWS,
  ReportExportsService,
} from "./report-exports.service";

const READ = {
  resource: EResource.INVENTORY_REPORTS,
  action: EPermissionAction.READ,
};

const GROUP = EReportGroup.INVENTORY;

/** The filters a report was run with, as a line under its title. */
export const describeFilters = (
  report: IInventoryReport,
  query: TInventoryReportQuery,
): string =>
  [
    `As of ${report.generatedOn}`,
    query.from || query.to
      ? `${query.from ?? "the start"} to ${query.to ?? "today"}`
      : null,
    query.days ? `${query.days} days` : null,
    `Stock values in ${report.baseCurrency}`,
  ]
    .filter(Boolean)
    .join(" · ");

@ApiTags("Inventory reports")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
@Controller("inventory-reports")
export class InventoryReportsController {
  constructor(
    private readonly reports: InventoryReportsService,
    private readonly exports: InventoryReportExportService,
    private readonly exportJobs: ReportExportsService,
  ) {}

  @Get()
  @RequirePermissions(READ)
  list(): Promise<IInventoryReportInfo[]> {
    return this.reports.list(EReportGroup.INVENTORY);
  }

  /**
   * Draft purchase orders for what the reorder report suggests — it writes
   * orders, so it asks for the grant to create them. Declared before
   * `:report` so it wins.
   */
  @Post("reorder/purchase-orders")
  @RequirePermissions({
    resource: EResource.PURCHASE_ORDERS,
    action: EPermissionAction.CREATE,
  })
  createReorderOrders(
    @Body(new ZodValidationPipe(createReorderPurchaseOrdersSchema))
    body: TCreateReorderPurchaseOrdersData,
  ): Promise<TCreateReorderPurchaseOrdersResponse> {
    return this.reports.createReorderOrders(body);
  }

  /** The signed-in user's own background exports — declared before `:report`. */
  @Get("exports")
  @RequirePermissions(READ)
  listExports(): Promise<IReportExport[]> {
    return this.exportJobs.list(GROUP);
  }

  /**
   * A finished background export. The id is looked up inside the signed-in
   * user's own business only — another business's id is a 404.
   */
  @Get("exports/:id/download")
  @SkipEncryption()
  @RequirePermissions(READ)
  async downloadExport(
    @Param("id", ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const { export: file, stream } = await this.exportJobs.openDownload(id, GROUP);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${file.fileName}"`,
    );
    stream.pipe(res);
  }

  /**
   * Asks for a report as a file: a small one is downloaded straight away, a
   * large one is prepared in the background and announced by a notification.
   */
  @Post(":report/exports")
  @RequirePermissions(READ)
  requestExport(
    @Param("report", new ParseEnumPipe(EInventoryReport)) report: EInventoryReport,
    @Body(new ZodValidationPipe(inventoryReportQuerySchema))
    body: TInventoryReportQuery,
  ): Promise<TRequestReportExportResponse> {
    return this.exportJobs.request(GROUP, report, body);
  }

  @Get(":report")
  @RequirePermissions(READ)
  run(
    @Param("report", new ParseEnumPipe(EInventoryReport)) report: EInventoryReport,
    @Query(new ZodValidationPipe(inventoryReportQuerySchema))
    query: TInventoryReportQuery,
  ): Promise<IInventoryReport> {
    return this.reports.run(report, query, EReportGroup.INVENTORY);
  }

  /** The same report, streamed as `.xlsx`. */
  @Get(":report/export")
  @SkipEncryption()
  @RequirePermissions(READ)
  async export(
    @Param("report", new ParseEnumPipe(EInventoryReport)) report: EInventoryReport,
    @Query(new ZodValidationPipe(inventoryReportQuerySchema))
    query: TInventoryReportQuery,
    @Res() res: Response,
  ): Promise<void> {
    const data = await this.reports.run(report, query, GROUP, {
      limit: INLINE_EXPORT_ROWS,
    });
    const workbook = this.exports.toWorkbook(data);

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${report}_${data.generatedOn}.xlsx"`,
    );
    await workbook.xlsx.write(res);
    res.end();
  }

  /**
   * Raw `text/html`, laid out for print-to-PDF from the browser — the way an
   * invoice is. Uses `@Res()` directly so the global `BrowserHtmlInterceptor`
   * never wraps this body.
   */
  @Get(":report/print")
  @RequirePermissions(READ)
  async print(
    @Param("report", new ParseEnumPipe(EInventoryReport)) report: EInventoryReport,
    @Query(new ZodValidationPipe(inventoryReportQuerySchema))
    query: TInventoryReportQuery,
    @Res() res: Response,
  ): Promise<void> {
    const data = await this.reports.run(report, query, GROUP, {
      limit: INLINE_EXPORT_ROWS,
    });
    res.type("html").send(this.exports.toHtml(data, describeFilters(data, query)));
  }
}
