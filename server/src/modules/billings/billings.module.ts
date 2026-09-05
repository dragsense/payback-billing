import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { BillingEntity } from "./entities";
import { BillingsController } from "./billings.controller";
import { BillingsService } from "./billings.service";

@Module({
  imports: [TypeOrmModule.forFeature([BillingEntity]), RolesModule],
  controllers: [BillingsController],
  providers: [BillingsService],
  exports: [BillingsService, TypeOrmModule],
})
export class BillingsModule {}
