import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SALE_TYPE_SCENARIO_MAP } from "@payback-billing/contracts";
import { EntityService } from "../../../common/database";
import { ActivityLogRegistry } from "../../../common/activity-logs";
import type { AppConfig } from "../../../config";
import { SaleTypeEntity } from "../entities";
import { LookupCatalogService } from "../shared/lookup-catalog.service";
import { seedSaleTypes } from "../shared/lookup-seed";

@Injectable()
export class SaleTypesService extends LookupCatalogService<SaleTypeEntity> {
  constructor(
    entityService: EntityService,
    private readonly configService: ConfigService,
  ) {
    super(entityService, configService, {
      entity: SaleTypeEntity,
      moduleName: "sale-types",
      endpoint: "/api/sale-types",
      alias: "saleType",
      // Base seedLookupValues is unused here — serials are seeded via
      // seedSaleTypes() in onModuleInit below, from SALE_TYPE_SCENARIO_MAP.
      seedValues: [],
      label: "SaleTypesService",
    });
  }

  /**
   * Sale types carry FBR scenario serial numbers, which the shared
   * seedLookupValues() helper (value-only) can't populate. Everything else
   * mirrors the base onModuleInit — just swap the seeding call.
   */
  async onModuleInit() {
    ActivityLogRegistry.register({
      module: this.opts.moduleName,
      endpoints: [this.opts.endpoint],
      methods: ["POST", "DELETE"],
    });

    const app = this.configService.getOrThrow<AppConfig>("app");
    if (!app.seedEnabled) {
      this.logger.log(
        `Seed disabled (SEED_ENABLED=false); skipping ${this.opts.label}`,
      );
      return;
    }

    await seedSaleTypes(
      this.entity.getRepository(),
      SALE_TYPE_SCENARIO_MAP,
      this.logger,
      this.opts.label,
    );
  }
}
