import type {
  IEntitySettingsResponse,
  TSaveEntitySettingsData,
  TSaveEntitySettingsResponse,
  ICurrencySettings,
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

/** The currency the business issues billings in. */
class CurrencySettingsService extends BaseService<
  ICurrencySettings,
  TUpdateCurrencySettingsData,
  TUpdateCurrencySettingsData
> {
  constructor() {
    super("/settings/currency");
  }

  getCurrent() {
    return this.getSingle<ICurrencySettings>();
  }

  update(body: TUpdateCurrencySettingsData) {
    return this.put<ICurrencySettings>(body);
  }
}

export const currencySettingsService = new CurrencySettingsService();
