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
  inventoryReportQuerySchema,
  type IInventoryReport,
  type IInventoryReportInfo,
  type IReportExport,
  type IReportPartyOptions,
  type TInventoryReportQuery,
  type TRequestReportExportResponse,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { SkipEncryption } from "../../common/security";
import { ZodValidationPipe } from "../../common/validation";
import { InventoryReportExportService } from "./inventory-report-export.service";
import { describeFilters } from "./inventory-reports.controller";
import { InventoryReportsService } from "./inventory-reports.service";
import {
  INLINE_EXPORT_ROWS,
  ReportExportsService,
} from "./report-exports.service";

/** Sales are read from the billings, so whoever may read those may read these. */
const READ = {
  resource: EResource.BILLINGS,
  action: EPermissionAction.READ,
};

const GROUP = EReportGroup.SALES;

/**
 * The sales reports. The same report engine as the stock reports, on its own
 * path: these need neither the products plan feature nor inventory switched
 * on — a business that only bills has them too.
 */
@ApiTags("Sales reports")
@ApiBearerAuth("access-token")
@Controller("sales-reports")
export class SalesReportsController {
  constructor(
    private readonly reports: InventoryReportsService,
    private readonly exports: InventoryReportExportService,
    private readonly exportJobs: ReportExportsService,
  ) {}

  @Get()
  @RequirePermissions(READ)
  list(): Promise<IInventoryReportInfo[]> {
    return this.reports.list(GROUP);
  }

  /** Who the reports can be narrowed to — declared before `:report` so it wins. */
  @Get("options")
  @RequirePermissions(READ)
  options(): Promise<IReportPartyOptions> {
    return this.reports.partyOptions(GROUP);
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
    return this.reports.run(report, query, GROUP);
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

  /** Raw `text/html`, laid out for print-to-PDF from the browser. */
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
