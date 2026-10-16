import { randomUUID } from "node:crypto";
import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EUserLevels } from "@payback-billing/contracts";
import {
  BaseBusinessService,
  BaseUsersService,
  PLATFORM_BUSINESS_DOMAIN,
} from "../../../common/base";
import type { AppConfig } from "../../../config";

/**
 * The platform's own business (domain `www`), owned by the platform owner.
 * Rows without a tenant are moved into it by the `PlatformBusiness`
 * migration.
 *
 * `BusinessModule` imports `UsersModule`, so the platform owner seed has run
 * by the time this does.
 */
@Injectable()
export class PlatformBusinessSeed implements OnModuleInit {
  private readonly logger = new Logger(PlatformBusinessSeed.name);

  constructor(
    private readonly businesses: BaseBusinessService,
    private readonly users: BaseUsersService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    const app = this.config.getOrThrow<AppConfig>("app");
    if (!app.seedEnabled) {
      this.logger.log("Seed disabled (SEED_ENABLED=false); skipping platform business");
      return;
    }
    try {
      await this.run();
    } catch (err) {
      this.logger.error(
        "Failed to seed the platform business",
        err instanceof Error ? err.stack : String(err),
      );
    }
  }

  async run(): Promise<void> {
    if (await this.businesses.findPlatform()) return;
    const owner = await this.users.findByLevel(
      EUserLevels.PLATFORM_OWNER,
      true,
    );
    if (!owner) {
      this.logger.warn("No platform owner yet; platform business not created");
      return;
    }

    const app = this.config.getOrThrow<AppConfig>("app");
    const business = await this.businesses.create({
      name: app.name,
      domain: PLATFORM_BUSINESS_DOMAIN,
      tenantId: randomUUID(),
      userId: owner.id,
      isPlatform: true,
      // The owner already exists; the company comes with its integration.
    } as unknown as Parameters<BaseBusinessService["create"]>[0]);
    this.logger.log(`Platform business seeded (tenant ${business.tenantId})`);
  }
}
