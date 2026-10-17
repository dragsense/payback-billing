import {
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
import { EResource } from "@payback-billing/contracts";
import {
  BaseSettingsService,
  PermissionsService,
  type UserEntity,
} from "../../../common/base";

const ME_ALIAS = "me";

@Injectable()
export class UserSettingsService implements OnModuleInit {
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

    return {
      entityId,
      settings: await this.readSettings(entityId),
    };
  }

  async saveSettings(
    user: UserEntity,
    entityIdParam: string,
    body: TSaveEntitySettingsData,
  ): Promise<TSaveEntitySettingsResponse> {
    const entityId = this.resolveEntityId(user, entityIdParam);

    const own = entityId === user.id;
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
      settings: await this.readSettings(entityId),
    };
  }

  async deleteSetting(
    user: UserEntity,
    entityIdParam: string,
    key: string,
  ): Promise<TDeleteEntitySettingResponse> {
    const entityId = this.resolveEntityId(user, entityIdParam);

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
    // Everyone — the platform owner too — reaches only their own settings
    // here. Business-wide settings have their own admin-only endpoints.
    if (entityIdParam === ME_ALIAS || entityIdParam === user.id) return user.id;
    throw new NotFoundException("Settings not found");
  }

  /**
   * A user's own preferences. Currency and invoice numbering are business
   * settings with their own endpoints — the platform owner's are stored
   * against their user id, so they are dropped here.
   */
  private async readSettings(
    entityId: string,
  ): Promise<Record<string, unknown>> {
    const settings = await this.settings.getSettings(entityId);
    delete settings.billing;
    delete settings.currency;
    return settings;
  }

}
