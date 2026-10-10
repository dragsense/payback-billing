import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import type {
  IEntitySettingsResponse,
  TDeleteEntitySettingResponse,
  TSaveEntitySettingsData,
  TSaveEntitySettingsResponse,
} from "@payback-billing/contracts";
import {
  canSetCurrencySettings,
  resolveBillingSettings,
  EResource,
  EUserLevels,
} from "@payback-billing/contracts";
import {
  BaseSettingsService,
  PermissionsService,
  type UserEntity,
} from "../../common/base";

const ME_ALIAS = "me";

@Injectable()
export class EntitySettingsService implements OnModuleInit {
  constructor(
    private readonly settings: BaseSettingsService,
    private readonly permissions: PermissionsService,
  ) {}

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.SETTINGS);
  }

  async getSettings(
    user: UserEntity,
    entityIdParam: string,
  ): Promise<IEntitySettingsResponse> {
    const entityId = this.resolveEntityId(user, entityIdParam);
    this.assertCanAccess(user, entityId);

    return {
      entityId,
      settings: await this.readSettings(user, entityId),
    };
  }

  async saveSettings(
    user: UserEntity,
    entityIdParam: string,
    body: TSaveEntitySettingsData,
  ): Promise<TSaveEntitySettingsResponse> {
    const entityId = this.resolveEntityId(user, entityIdParam);
    this.assertCanAccess(user, entityId);

    const own = entityId === user.id;
    if (
      own &&
      (body.currency !== undefined || body.billing !== undefined) &&
      !canSetCurrencySettings(user.level as EUserLevels)
    ) {
      throw new ForbiddenException(
        "Currency and invoice settings are not available for this account",
      );
    }

    await this.settings.saveSettings(
      entityId,
      body,
      "",
      undefined,
      own ? (user.tenantId ?? null) : undefined,
    );

    return {
      message: "Settings saved",
      entityId,
      settings: await this.readSettings(user, entityId),
    };
  }

  async deleteSetting(
    user: UserEntity,
    entityIdParam: string,
    key: string,
  ): Promise<TDeleteEntitySettingResponse> {
    const entityId = this.resolveEntityId(user, entityIdParam);
    this.assertCanAccess(user, entityId);

    const deleted = await this.settings.deleteSetting(entityId, key);
    if (!deleted) throw new NotFoundException("Setting not found");

    return {
      message: "Setting deleted",
      entityId,
      key,
    };
  }

  /** Any feature module can inject BaseSettingsService directly for custom entity IDs. */
  resolveEntityId(user: UserEntity, entityIdParam: string): string {
    if (entityIdParam === ME_ALIAS) return user.id;
    return entityIdParam;
  }

  /** A user's own settings, minus the sections their level cannot use. */
  private async readSettings(
    user: UserEntity,
    entityId: string,
  ): Promise<Record<string, unknown>> {
    const settings = await this.settings.getSettings(entityId);
    if (
      entityId === user.id &&
      !canSetCurrencySettings(user.level as EUserLevels)
    ) {
      delete settings.currency;
      delete settings.billing;
    } else if (entityId === user.id && settings.billing) {
      // Shown as it will be applied — see `resolveBillingSettings`.
      settings.billing = resolveBillingSettings(
        settings.billing as Record<string, unknown>,
      );
    }
    return settings;
  }

  /**
   * Settings are looked up by entity id alone, with no tenant scope, so
   * reaching another entity's settings is limited to the platform owner.
   */
  private assertCanAccess(user: UserEntity, entityId: string): void {
    if (entityId === user.id) return;
    if (user.level === EUserLevels.PLATFORM_OWNER) return;
    throw new ForbiddenException("Cannot access settings for this entity");
  }
}
