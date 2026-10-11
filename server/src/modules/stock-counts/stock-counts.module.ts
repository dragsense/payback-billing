import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { InventoryMovementsModule } from "../inventory-movements";
import { InventorySettingsModule } from "../inventory-settings";
import { NumberSeriesModule } from "../number-series";
import { ProductsModule } from "../products";
import { StockAdjustmentsModule } from "../stock-adjustments";
import { WarehousesModule } from "../warehouses";
import { StockCountsController } from "./stock-counts.controller";
import { StockCountsService } from "./stock-counts.service";
import { StockCountEntity, StockCountItemEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([StockCountEntity, StockCountItemEntity]),
    RolesModule,
    InventorySettingsModule,
    WarehousesModule,
    ProductsModule,
    StockAdjustmentsModule,
    NumberSeriesModule,
    InventoryMovementsModule,
  ],
  controllers: [StockCountsController],
  providers: [StockCountsService],
  exports: [StockCountsService, TypeOrmModule],
})
export class StockCountsModule {}
