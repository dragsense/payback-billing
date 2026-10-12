import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { CashAccountsModule } from "../cash-accounts";
import { NumberSeriesModule } from "../number-series";
import { PurchasesModule } from "../purchases";
import { SuppliersModule } from "../suppliers";
import { SupplierPaymentsController } from "./supplier-payments.controller";
import { SupplierPaymentsService } from "./supplier-payments.service";
import {
  SupplierPaymentAllocationEntity,
  SupplierPaymentEntity,
} from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SupplierPaymentEntity,
      SupplierPaymentAllocationEntity,
    ]),
    RolesModule,
    SuppliersModule,
    PurchasesModule,
    NumberSeriesModule,
    CashAccountsModule,
  ],
  controllers: [SupplierPaymentsController],
  providers: [SupplierPaymentsService],
  exports: [SupplierPaymentsService, TypeOrmModule],
})
export class SupplierPaymentsModule {}
