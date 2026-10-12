import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { BillingsModule } from "../billings";
import { CompaniesModule } from "../companies";
import { DocumentPrintModule } from "../document-print";
import { CashAccountsModule } from "../cash-accounts";
import { NumberSeriesModule } from "../number-series";
import { SalesSettingsModule } from "../sales-settings";
import { ClientReceiptsController } from "./client-receipts.controller";
import { ClientReceiptsService } from "./client-receipts.service";
import {
  ClientReceiptAllocationEntity,
  ClientReceiptEntity,
} from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ClientReceiptEntity,
      ClientReceiptAllocationEntity,
    ]),
    RolesModule,
    CompaniesModule,
    BillingsModule,
    NumberSeriesModule,
    CashAccountsModule,
    DocumentPrintModule,
    SalesSettingsModule,
  ],
  controllers: [ClientReceiptsController],
  providers: [ClientReceiptsService],
  exports: [ClientReceiptsService, TypeOrmModule],
})
export class ClientReceiptsModule {}
