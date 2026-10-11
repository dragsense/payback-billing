import { BullModule } from "@nestjs/bull";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BullBoardModule } from "@bull-board/nestjs";
import { BullAdapter } from "@bull-board/api/bullAdapter";
import { isBullBoardEnabled } from "../../config/bull-board.config";
import {
  BaseBusinessModule,
  BaseNotificationsModule,
  RolesModule,
} from "../../common/base";
import { EventsModule } from "../../common/events";
import { FileUploadModule } from "../../common/file-upload";
import { ClientsModule } from "../clients";
import { BusinessIntegrationsModule } from "../business-integrations";
import { CompaniesModule } from "../companies";
import { InventoryMovementsModule } from "../inventory-movements";
import { ProductSerialsModule } from "../product-serials";
import { InventorySettingsModule } from "../inventory-settings";
import { ProductsModule } from "../products";
import { WarehousesModule } from "../warehouses";
import {
  BillingBackupEntity,
  BillingEntity,
  BillingHistoryEntity,
  BillingLineItemEntity,
} from "./entities";
import { BillingsController } from "./billings.controller";
import { BillingsService } from "./billings.service";
import { InvoiceService } from "./invoice.service";
import { BillingBackupController } from "./controllers/billing-backup.controller";
import { BillingImportController } from "./controllers/billing-import.controller";
import {
  BILLING_QUEUE,
  BillingBackupProcessor,
  BillingBackupService,
  BillingEmailService,
  BillingEventListenerService,
  BillingExportService,
  BillingHistoryService,
  BillingImportProcessor,
  BillingImportService,
  BillingIntegrationSubmissionService,
  BillingStockService,
} from "./services";
import { BillingNotificationService } from "./services/billing-notification.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BillingEntity,
      BillingLineItemEntity,
      BillingHistoryEntity,
      BillingBackupEntity,
    ]),
    BullModule.registerQueue({ name: BILLING_QUEUE }),
    ...(isBullBoardEnabled()
      ? [BullBoardModule.forFeature({ name: BILLING_QUEUE, adapter: BullAdapter })]
      : []),
    RolesModule,
    ProductsModule,
    InventoryMovementsModule,
    ProductSerialsModule,
    InventorySettingsModule,
    WarehousesModule,
    BaseBusinessModule,
    CompaniesModule,
    BusinessIntegrationsModule,
    ClientsModule,
    FileUploadModule,
    EventsModule,
    BaseNotificationsModule,
  ],
  // `billings/import` and `billings-backups` are declared before
  // `BillingsController` so their static paths win over its `:id` route.
  controllers: [
    BillingImportController,
    BillingBackupController,
    BillingsController,
  ],
  providers: [
    BillingsService,
    InvoiceService,
    BillingHistoryService,
    BillingStockService,
    BillingEmailService,
    BillingEventListenerService,
    BillingNotificationService,
    BillingExportService,
    BillingImportService,
    BillingImportProcessor,
    BillingBackupService,
    BillingBackupProcessor,
    BillingIntegrationSubmissionService,
  ],
  exports: [BillingsService, BillingHistoryService, TypeOrmModule],
})
export class BillingsModule {}
