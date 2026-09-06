import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { InventoryMovementsController } from "./inventory-movements.controller";
import { InventoryMovementsService } from "./inventory-movements.service";
import { InventoryMovementEntity } from "./entities";

@Module({
  imports: [TypeOrmModule.forFeature([InventoryMovementEntity]), RolesModule],
  controllers: [InventoryMovementsController],
  providers: [InventoryMovementsService],
  exports: [InventoryMovementsService, TypeOrmModule],
})
export class InventoryMovementsModule {}
