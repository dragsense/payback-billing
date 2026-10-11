import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { NumberSeriesModule } from "../number-series";
import { ProductsModule } from "../products";
import { SuppliersController } from "./suppliers.controller";
import { SuppliersService } from "./suppliers.service";
import { SupplierEntity, SupplierProductEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([SupplierEntity, SupplierProductEntity]),
    RolesModule,
    NumberSeriesModule,
    ProductsModule,
  ],
  controllers: [SuppliersController],
  providers: [SuppliersService],
  exports: [SuppliersService, TypeOrmModule],
})
export class SuppliersModule {}
