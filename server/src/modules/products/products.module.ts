import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { InventoryMovementsModule } from "../inventory-movements";
import { ProductsController } from "./products.controller";
import { ProductsService } from "./products.service";
import { ProductEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([ProductEntity]),
    RolesModule,
    InventoryMovementsModule,
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService, TypeOrmModule],
})
export class ProductsModule {}
