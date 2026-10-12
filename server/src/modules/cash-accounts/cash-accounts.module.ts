import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { CashAccountsController } from "./cash-accounts.controller";
import { CashAccountsService } from "./cash-accounts.service";
import { CashAccountEntity } from "./entities/cash-account.entity";

/**
 * Its balances and books read the receipts and supplier payments tables
 * directly, so it depends on neither module — both of them use this one.
 */
@Module({
  imports: [TypeOrmModule.forFeature([CashAccountEntity]), RolesModule],
  controllers: [CashAccountsController],
  providers: [CashAccountsService],
  exports: [CashAccountsService, TypeOrmModule],
})
export class CashAccountsModule {}
