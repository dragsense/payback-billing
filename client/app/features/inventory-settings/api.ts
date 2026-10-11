import type {
  IInventorySettings,
  TUpdateInventorySettingsData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class InventorySettingsService extends BaseService<
  IInventorySettings,
  TUpdateInventorySettingsData,
  TUpdateInventorySettingsData
> {
  constructor() {
    super("/inventory-settings");
  }

  getCurrent() {
    return this.getSingle<IInventorySettings>();
  }

  update(body: TUpdateInventorySettingsData) {
    return this.put<IInventorySettings>(body);
  }
}

export const inventorySettingsService = new InventorySettingsService();
