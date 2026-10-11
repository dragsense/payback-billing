import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { InventoryMovementsController } from "./inventory-movements.controller";
import { InventoryMovementsService } from "./inventory-movements.service";
import { StockLedgerService } from "./stock-ledger.service";
import {
  BatchEntity,
  InventoryMovementEntity,
  StockBalanceEntity,
} from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      InventoryMovementEntity,
      StockBalanceEntity,
      BatchEntity,
    ]),
    RolesModule,
  ],
  controllers: [InventoryMovementsController],
  providers: [InventoryMovementsService, StockLedgerService],
  exports: [InventoryMovementsService, StockLedgerService, TypeOrmModule],
})
export class InventoryMovementsModule {}
