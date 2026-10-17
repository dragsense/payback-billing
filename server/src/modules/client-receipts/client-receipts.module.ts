import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { BillingsModule } from "../billings";
import { CompaniesModule } from "../companies";
import { DocumentPrintModule } from "../document-print";
import { CashAccountsModule } from "../cash-accounts";
import { NumberSeriesModule } from "../number-series";
import { SettingsModule } from "../settings";
import { ClientReceiptsController } from "./client-receipts.controller";
import { ClientReceiptsService } from "./client-receipts.service";
import {
  ClientReceiptAllocationEntity,
  ClientReceiptEntity,
  ClientReceiptRefundEntity,
} from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ClientReceiptEntity,
      ClientReceiptAllocationEntity,
      ClientReceiptRefundEntity,
    ]),
    RolesModule,
    CompaniesModule,
    BillingsModule,
    NumberSeriesModule,
    CashAccountsModule,
    DocumentPrintModule,
    SettingsModule,
  ],
  controllers: [ClientReceiptsController],
  providers: [ClientReceiptsService],
  exports: [ClientReceiptsService, TypeOrmModule],
})
export class ClientReceiptsModule {}
