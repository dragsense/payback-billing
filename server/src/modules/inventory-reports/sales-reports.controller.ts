import {
  Controller,
  Get,
  Param,
  ParseEnumPipe,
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
  type TInventoryReportQuery,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { SkipEncryption } from "../../common/security";
import { ZodValidationPipe } from "../../common/validation";
import { InventoryReportExportService } from "./inventory-report-export.service";
import { describeFilters } from "./inventory-reports.controller";
import { InventoryReportsService } from "./inventory-reports.service";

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
  ) {}

  @Get()
  @RequirePermissions(READ)
  list(): Promise<IInventoryReportInfo[]> {
    return this.reports.list(GROUP);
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
    const data = await this.reports.run(report, query, GROUP);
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
    const data = await this.reports.run(report, query, GROUP);
    res.type("html").send(this.exports.toHtml(data, describeFilters(data, query)));
  }
}
