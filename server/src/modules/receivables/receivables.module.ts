import { Module } from "@nestjs/common";
import { RolesModule } from "../../common/base";
import { BillingsModule } from "../billings";
import { CompaniesModule } from "../companies";
import { SettingsModule } from "../settings";
import { ReceivablesController } from "./receivables.controller";
import { ReceivablesService } from "./receivables.service";

/**
 * Reads the billings — it owns no table, so that module is imported for its
 * entities to be registered before the reports run.
 */
@Module({
  imports: [RolesModule, SettingsModule, BillingsModule, CompaniesModule],
  controllers: [ReceivablesController],
  providers: [ReceivablesService],
  exports: [ReceivablesService],
})
export class ReceivablesModule {}
