import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { GoodsReceiptsModule } from "../goods-receipts";
import { InventoryMovementsModule } from "../inventory-movements";
import { InventorySettingsModule } from "../inventory-settings";
import { NumberSeriesModule } from "../number-series";
import { PurchasesModule } from "../purchases";
import { LandedCostsController } from "./landed-costs.controller";
import { LandedCostsService } from "./landed-costs.service";
import {
  LandedCostAllocationEntity,
  LandedCostChargeEntity,
  LandedCostEntity,
} from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LandedCostEntity,
      LandedCostChargeEntity,
      LandedCostAllocationEntity,
    ]),
    RolesModule,
    InventorySettingsModule,
    GoodsReceiptsModule,
    PurchasesModule,
    NumberSeriesModule,
    InventoryMovementsModule,
  ],
  controllers: [LandedCostsController],
  providers: [LandedCostsService],
  exports: [LandedCostsService, TypeOrmModule],
})
export class LandedCostsModule {}
