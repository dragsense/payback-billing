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
import { CurrencySettingsService } from "../currency/currency-settings.service";

const ME_ALIAS = "me";

@Injectable()
export class UserSettingsService implements OnModuleInit {
  constructor(
    private readonly settings: BaseSettingsService,
    private readonly permissions: PermissionsService,
    private readonly currency: CurrencySettingsService,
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
      settings: await this.readSettings(user, entityId),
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
      settings: await this.readSettings(user, entityId),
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
    if (entityIdParam === ME_ALIAS) return user.id;
    return entityIdParam;
  }

  /**
   * A user's settings. Their own come with the business's currency, which
   * lives with the business; invoice numbering has its own endpoint.
   */
  private async readSettings(
    user: UserEntity,
    entityId: string,
  ): Promise<Record<string, unknown>> {
    const settings = await this.settings.getSettings(entityId);
    delete settings.billing;
    delete settings.currency;
    if (entityId === user.id) {
      settings.currency = await this.currency.get();
    }
    return settings;
  }

}
