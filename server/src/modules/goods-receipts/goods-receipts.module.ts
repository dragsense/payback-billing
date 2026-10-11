import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { InventoryMovementsModule } from "../inventory-movements";
import { ProductSerialsModule } from "../product-serials";
import { InventorySettingsModule } from "../inventory-settings";
import { NumberSeriesModule } from "../number-series";
import { ProductsModule } from "../products";
import { PurchaseOrdersModule } from "../purchase-orders";
import { SuppliersModule } from "../suppliers";
import { WarehousesModule } from "../warehouses";
import { GoodsReceiptsController } from "./goods-receipts.controller";
import { GoodsReceiptsService } from "./goods-receipts.service";
import { GoodsReceiptEntity, GoodsReceiptItemEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([GoodsReceiptEntity, GoodsReceiptItemEntity]),
    RolesModule,
    InventorySettingsModule,
    WarehousesModule,
    SuppliersModule,
    ProductsModule,
    NumberSeriesModule,
    InventoryMovementsModule,
    ProductSerialsModule,
    PurchaseOrdersModule,
  ],
  controllers: [GoodsReceiptsController],
  providers: [GoodsReceiptsService],
  exports: [GoodsReceiptsService, TypeOrmModule],
})
export class GoodsReceiptsModule {}
