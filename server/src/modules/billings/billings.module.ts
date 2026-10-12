import { BullModule } from "@nestjs/bull";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BullBoardModule } from "@bull-board/nestjs";
import { BullAdapter } from "@bull-board/api/bullAdapter";
import {
  EBackupType,
  EDataImportType,
  EResource,
} from "@payback-billing/contracts";
import { isBullBoardEnabled } from "../../config/bull-board.config";
import {
  BaseBusinessModule,
  BaseNotificationsModule,
  RolesModule,
} from "../../common/base";
import { EventsModule } from "../../common/events";
import { FileUploadModule } from "../../common/file-upload";
import { BackupsModule, createBackupController } from "../backups";
import { ClientsModule } from "../clients";
import { BusinessIntegrationsModule } from "../business-integrations";
import { CompaniesModule } from "../companies";
import {
  DataImportsModule,
  createDataImportController,
} from "../data-imports";
import { InventoryMovementsModule } from "../inventory-movements";
import { InventorySettingsModule } from "../inventory-settings";
import { ProductsModule } from "../products";
import { SalesSettingsModule } from "../sales-settings";
import { WarehousesModule } from "../warehouses";
import {
  BillingEntity,
  BillingHistoryEntity,
  BillingLineItemEntity,
} from "./entities";
import { BillingsController } from "./billings.controller";
import { BillingsService } from "./billings.service";
import { InvoiceService } from "./invoice.service";
import { BillingImportController } from "./controllers/billing-import.controller";
import {
  BILLING_QUEUE,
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
import { BillingGeneralImportService } from "./services/billing-general-import.service";
import { BillingNotificationService } from "./services/billing-notification.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BillingEntity,
      BillingLineItemEntity,
      BillingHistoryEntity,
    ]),
    BullModule.registerQueue({ name: BILLING_QUEUE }),
    ...(isBullBoardEnabled()
      ? [BullBoardModule.forFeature({ name: BILLING_QUEUE, adapter: BullAdapter })]
      : []),
    RolesModule,
    ProductsModule,
    InventoryMovementsModule,
    InventorySettingsModule,
    SalesSettingsModule,
    WarehousesModule,
    BaseBusinessModule,
    CompaniesModule,
    BusinessIntegrationsModule,
    ClientsModule,
    FileUploadModule,
    DataImportsModule,
    BackupsModule,
    EventsModule,
    BaseNotificationsModule,
  ],
  // `billings/import` is declared before `BillingsController` so its static
  // paths win over its `:id` route.
  controllers: [
    BillingImportController,
    BillingsController,
    createBackupController(EBackupType.BILLINGS, {
      resource: EResource.BILLINGS,
    }),
    // The general (mapped) import, and the record of the tax imports.
    createDataImportController(EDataImportType.BILLINGS, {
      resource: EResource.BILLINGS,
    }),
    createDataImportController(EDataImportType.BILLING_TAX, {
      resource: EResource.BILLINGS,
    }),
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
    BillingGeneralImportService,
    BillingBackupService,
    BillingIntegrationSubmissionService,
  ],
  exports: [BillingsService, BillingHistoryService, TypeOrmModule],
})
export class BillingsModule {}
