import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseSettingsModule, RolesModule } from "../../common/base";
import { WarehousesController } from "./warehouses.controller";
import { WarehousesService } from "./warehouses.service";
import { WarehouseEntity, WarehouseLocationEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([WarehouseEntity, WarehouseLocationEntity]),
    RolesModule,
    BaseSettingsModule,
  ],
  controllers: [WarehousesController],
  providers: [WarehousesService],
  exports: [WarehousesService, TypeOrmModule],
})
export class WarehousesModule {}
