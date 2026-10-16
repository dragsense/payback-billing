import { Injectable, Logger, OnModuleInit, ConflictException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PermissionsService } from "../../../common/base";
import type { AppConfig, PlatformOwnerConfig } from "../../../config";
import { UsersService } from "../users.service";

/**
 * Seeds PLATFORM_OWNER once from PLATFORM_OWNER_* env.
 * Privilege bundle + settings run via UsersService.afterCreate.
 */
@Injectable()
export class PlatformOwnerSeed implements OnModuleInit {
  private readonly logger = new Logger(PlatformOwnerSeed.name);

  constructor(
    private readonly users: UsersService,
    private readonly permissions: PermissionsService,
    private readonly config: ConfigService,
  ) { }

  async onModuleInit() {
    await this.run();
  }

  async run(): Promise<void> {
    const app = this.config.getOrThrow<AppConfig>("app");
    if (!app.seedEnabled) {
      this.logger.log("Seed disabled (SEED_ENABLED=false); skipping platform owner");
      return;
    }

    await this.permissions.ensureAllResources();

    const cfg = this.config.getOrThrow<PlatformOwnerConfig>("platformOwner");
    this.logger.log(`Creating platform owner user: ${cfg.email}`);

    try {
      const user = await this.users.createPlatformOwner({
        email: cfg.email,
        password: cfg.password,
        firstName: cfg.firstName || "Platform Owner",
        lastName: cfg.lastName || "User",
      });

      this.logger.log(`Platform owner seeded: ${user.email} (${user.id})`);
    } catch (err) {
      if (err instanceof ConflictException) {
        this.logger.warn("Platform owner already exists");
      } else {
        this.logger.error(
          "Failed to seed platform owner",
          err instanceof Error ? err.stack : String(err),
        );
      }
    }
  }
}
