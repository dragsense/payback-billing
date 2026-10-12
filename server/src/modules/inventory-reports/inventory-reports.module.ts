import { BullModule } from "@nestjs/bull";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { FileUploadModule } from "../../common/file-upload";
import { InventorySettingsModule } from "../inventory-settings";
import { NotificationsModule } from "../notifications";
import { PurchaseOrdersModule } from "../purchase-orders";
import { ReportExportEntity } from "./entities/report-export.entity";
import { InventoryReportExportService } from "./inventory-report-export.service";
import { InventoryReportsController } from "./inventory-reports.controller";
import { InventoryReportsService } from "./inventory-reports.service";
import { ReportExportProcessor } from "./report-exports.processor";
import { REPORT_QUEUE, ReportExportsService } from "./report-exports.service";
import { SalesReportsController } from "./sales-reports.controller";
import { StaffReportsController } from "./staff-reports.controller";

@Module({
  imports: [
    TypeOrmModule.forFeature([ReportExportEntity]),
    BullModule.registerQueue({ name: REPORT_QUEUE }),
    RolesModule,
    FileUploadModule,
    NotificationsModule,
    InventorySettingsModule,
    PurchaseOrdersModule,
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
    ReportExportProcessor,
  ],
  exports: [InventoryReportsService],
})
export class InventoryReportsModule {}
