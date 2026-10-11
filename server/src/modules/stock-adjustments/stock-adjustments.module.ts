import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { InventoryMovementsModule } from "../inventory-movements";
import { InventorySettingsModule } from "../inventory-settings";
import { NumberSeriesModule } from "../number-series";
import { ProductsModule } from "../products";
import { WarehousesModule } from "../warehouses";
import { StockAdjustmentsController } from "./stock-adjustments.controller";
import { StockAdjustmentsService } from "./stock-adjustments.service";
import { StockAdjustmentEntity, StockAdjustmentItemEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([StockAdjustmentEntity, StockAdjustmentItemEntity]),
    RolesModule,
    InventorySettingsModule,
    WarehousesModule,
    ProductsModule,
    NumberSeriesModule,
    InventoryMovementsModule,
  ],
  controllers: [StockAdjustmentsController],
  providers: [StockAdjustmentsService],
  exports: [StockAdjustmentsService, TypeOrmModule],
})
export class StockAdjustmentsModule {}
