import type {
  IEntitySettingsResponse,
  TSaveEntitySettingsData,
  TSaveEntitySettingsResponse,
  TCurrencySettings,
  TUpdateCurrencySettingsData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class SettingsService extends BaseService<
  IEntitySettingsResponse,
  TSaveEntitySettingsData,
  TSaveEntitySettingsData
> {
  constructor() {
    super("/settings/user");
  }

  getMe() {
    return this.getSingle<IEntitySettingsResponse>(undefined, "/me");
  }

  updateMe(body: TSaveEntitySettingsData) {
    return this.put<TSaveEntitySettingsResponse>(body, undefined, "/me");
  }
}

export const settingsService = new SettingsService();

/** The currency the signed-in user issues billings in. */
class CurrencySettingsService extends BaseService<
  TCurrencySettings,
  TUpdateCurrencySettingsData,
  TUpdateCurrencySettingsData
> {
  constructor() {
    super("/settings/currency");
  }

  update(body: TUpdateCurrencySettingsData) {
    return this.put<TCurrencySettings>(body);
  }
}

export const currencySettingsService = new CurrencySettingsService();
