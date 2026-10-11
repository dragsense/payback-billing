import { Module } from "@nestjs/common";
import { RolesModule } from "../../common/base";
import { InventorySettingsModule } from "../inventory-settings";
import { PurchaseOrdersModule } from "../purchase-orders";
import { InventoryReportExportService } from "./inventory-report-export.service";
import { InventoryReportsController } from "./inventory-reports.controller";
import { InventoryReportsService } from "./inventory-reports.service";
import { SalesReportsController } from "./sales-reports.controller";
import { StaffReportsController } from "./staff-reports.controller";

@Module({
  imports: [RolesModule, InventorySettingsModule, PurchaseOrdersModule],
  controllers: [
    InventoryReportsController,
    SalesReportsController,
    StaffReportsController,
  ],
  providers: [InventoryReportsService, InventoryReportExportService],
  exports: [InventoryReportsService],
})
export class InventoryReportsModule {}
