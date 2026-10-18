import { Module } from "@nestjs/common";
import { RolesModule } from "../../common/base";
import { PurchasesModule } from "../purchases";
import { SupplierPaymentsModule } from "../supplier-payments";
import { SuppliersModule } from "../suppliers";
import { SettingsModule } from "../settings";
import { PayablesController } from "./payables.controller";
import { PayablesService } from "./payables.service";

/**
 * Reads purchases and supplier payments — it owns no table, so those modules
 * are imported for their entities to be registered before the reports run.
 */
@Module({
  imports: [
    RolesModule,
    SettingsModule,
    SuppliersModule,
    PurchasesModule,
    SupplierPaymentsModule,
  ],
  controllers: [PayablesController],
  providers: [PayablesService],
  exports: [PayablesService],
})
export class PayablesModule {}
