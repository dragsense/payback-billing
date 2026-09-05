import type {
  IEntitySettingsResponse,
  TSaveEntitySettingsData,
  TSaveEntitySettingsResponse,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class SettingsService extends BaseService<
  IEntitySettingsResponse,
  TSaveEntitySettingsData,
  TSaveEntitySettingsData
> {
  constructor() {
    super("/entity-settings");
  }

  getMe() {
    return this.getSingle<IEntitySettingsResponse>(undefined, "/me");
  }

  updateMe(body: TSaveEntitySettingsData) {
    return this.put<TSaveEntitySettingsResponse>(body, undefined, "/me");
  }
}

export const settingsService = new SettingsService();
