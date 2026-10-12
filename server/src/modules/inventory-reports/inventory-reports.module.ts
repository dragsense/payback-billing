import { Module } from "@nestjs/common";
import { RolesModule } from "../../common/base";
import { BackupsModule } from "../backups";
import { InventorySettingsModule } from "../inventory-settings";
import { InventoryReportExportService } from "./inventory-report-export.service";
import { InventoryReportsController } from "./inventory-reports.controller";
import { InventoryReportsService } from "./inventory-reports.service";
import { ReportExportsService } from "./report-exports.service";
import { SalesReportsController } from "./sales-reports.controller";
import { StaffReportsController } from "./staff-reports.controller";

@Module({
  imports: [
    RolesModule,
    BackupsModule,
    InventorySettingsModule,
  ],
  controllers: [
    InventoryReportsController,
    SalesReportsController,
    StaffReportsController,
  ],
  providers: [
    InventoryReportsService,
    InventoryReportExportService,
    ReportExportsService,
  ],
  exports: [InventoryReportsService],
})
export class InventoryReportsModule {}
