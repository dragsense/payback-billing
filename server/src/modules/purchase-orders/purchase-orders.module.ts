import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { InventorySettingsModule } from "../inventory-settings";
import { NumberSeriesModule } from "../number-series";
import { ProductsModule } from "../products";
import { SuppliersModule } from "../suppliers";
import { WarehousesModule } from "../warehouses";
import { PurchaseOrdersController } from "./purchase-orders.controller";
import { PurchaseOrdersService } from "./purchase-orders.service";
import { PurchaseOrderEntity, PurchaseOrderItemEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([PurchaseOrderEntity, PurchaseOrderItemEntity]),
    RolesModule,
    InventorySettingsModule,
    WarehousesModule,
    SuppliersModule,
    ProductsModule,
    NumberSeriesModule,
  ],
  controllers: [PurchaseOrdersController],
  providers: [PurchaseOrdersService],
  exports: [PurchaseOrdersService, TypeOrmModule],
})
export class PurchaseOrdersModule {}
