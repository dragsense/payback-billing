import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseBusinessModule, RolesModule } from "../../common/base";
import { CompanyInformationModule } from "../company-information";
import { ProductsModule } from "../products";
import { BillingEntity, BillingLineItemEntity } from "./entities";
import { BillingsController } from "./billings.controller";
import { BillingsService } from "./billings.service";
import { InvoiceService } from "./invoice.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([BillingEntity, BillingLineItemEntity]),
    RolesModule,
    ProductsModule,
    BaseBusinessModule,
    CompanyInformationModule,
  ],
  controllers: [BillingsController],
  providers: [BillingsService, InvoiceService],
  exports: [BillingsService, TypeOrmModule],
})
export class BillingsModule {}
