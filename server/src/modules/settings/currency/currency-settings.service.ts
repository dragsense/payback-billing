import {
  BadRequestException,
  Injectable,
  OnModuleInit,
} from "@nestjs/common";
import {
  resolveCurrencySettings,
  type ICurrencySettings,
  type TUpdateCurrencySettingsData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../../common/activity-logs";
import { BaseSettingsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { businessSettingsEntityId } from "../settings.scope";

/** Currency lives under `currency.*`. */
const CURRENCY_SETTINGS_PREFIX = "currency";

/**
 * The currency a business issues billings in — stored against the business
 * (the platform owner: their user id). Who may write it is decided on the
 * controller.
 */
@Injectable()
export class CurrencySettingsService implements OnModuleInit {
  constructor(private readonly settings: BaseSettingsService) {}

  onModuleInit() {
    ActivityLogRegistry.register({
      module: "currency-settings",
      endpoints: ["/api/settings/currency"],
      methods: ["PUT"],
    });
  }

  async get(): Promise<ICurrencySettings> {
    const entityId = businessSettingsEntityId();
    const stored = entityId
      ? await this.settings.getSettings(entityId, CURRENCY_SETTINGS_PREFIX)
      : {};
    return resolveCurrencySettings(stored);
  }

  async update(input: TUpdateCurrencySettingsData): Promise<ICurrencySettings> {
    const entityId = businessSettingsEntityId();
    if (!entityId) {
      throw new BadRequestException(
        "Currency settings belong to a business or the platform owner — sign in to one to change them",
      );
    }
    await this.settings.saveSettings(
      entityId,
      { ...input },
      CURRENCY_SETTINGS_PREFIX,
      undefined,
      RequestContext.get("tenantId") ?? null,
    );
    return this.get();
  }
}
