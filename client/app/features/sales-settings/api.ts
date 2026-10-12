import type {
  ISalesSettings,
  TUpdateSalesSettingsData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class SalesSettingsService extends BaseService<
  ISalesSettings,
  TUpdateSalesSettingsData,
  TUpdateSalesSettingsData
> {
  constructor() {
    super("/sales-settings");
  }

  getCurrent() {
    return this.getSingle<ISalesSettings>();
  }

  update(body: TUpdateSalesSettingsData) {
    return this.put<ISalesSettings>(body);
  }
}

export const salesSettingsService = new SalesSettingsService();
