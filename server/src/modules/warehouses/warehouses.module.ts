import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { WarehousesService } from "./warehouses.service";
import { WarehouseEntity, WarehouseLocationEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([WarehouseEntity, WarehouseLocationEntity]),
  ],
  providers: [WarehousesService],
  exports: [WarehousesService, TypeOrmModule],
})
export class WarehousesModule {}
