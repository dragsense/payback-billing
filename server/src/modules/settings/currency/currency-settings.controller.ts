import { Body, Controller, Get, Put } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  updateCurrencySettingsSchema,
  type ICurrencySettings,
  type TUpdateCurrencySettingsData,
} from "@payback-billing/contracts";
import { RequirePermissions, RequireUserLevels } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { CurrencySettingsService } from "./currency-settings.service";

@ApiTags("Currency settings")
@ApiBearerAuth("access-token")
@Controller("settings/currency")
export class CurrencySettingsController {
  constructor(private readonly currencySettings: CurrencySettingsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.SETTINGS,
    action: EPermissionAction.READ,
  })
  get(): Promise<ICurrencySettings> {
    return this.currencySettings.get();
  }

  /** Admin and platform owner only. */
  @Put()
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN)
  @RequirePermissions({
    resource: EResource.SETTINGS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Body(new ZodValidationPipe(updateCurrencySettingsSchema))
    body: TUpdateCurrencySettingsData,
  ): Promise<ICurrencySettings> {
    return this.currencySettings.update(body);
  }
}
