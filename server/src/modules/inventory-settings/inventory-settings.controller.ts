import { Body, Controller, Get, Put } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  ESubscriptionFeatures,
  EUserLevels,
  updateInventorySettingsSchema,
  type IInventorySettings,
  type TUpdateInventorySettingsData,
} from "@payback-billing/contracts";
import {
  MaxUserLevel,
  RequireFeatures,
  RequirePermissions,
} from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { InventorySettingsService } from "./inventory-settings.service";

@ApiTags("Inventory settings")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
@Controller("inventory-settings")
export class InventorySettingsController {
  constructor(private readonly inventorySettings: InventorySettingsService) {}

  /**
   * No permission of its own: every screen in the module needs the switches
   * to know what to show, whoever is looking at it.
   */
  @Get()
  get(): Promise<IInventorySettings> {
    return this.inventorySettings.get();
  }

  /** The business admin (or above) only — never staff, whatever their role. */
  @Put()
  @MaxUserLevel(EUserLevels.ADMIN)
  @RequirePermissions({
    resource: EResource.INVENTORY_SETTINGS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Body(new ZodValidationPipe(updateInventorySettingsSchema))
    body: TUpdateInventorySettingsData,
  ): Promise<IInventorySettings> {
    return this.inventorySettings.update(body);
  }
}
