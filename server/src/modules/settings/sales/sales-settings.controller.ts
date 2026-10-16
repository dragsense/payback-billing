import { Body, Controller, Get, Put } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  updateSalesSettingsSchema,
  type ISalesSettings,
  type TUpdateSalesSettingsData,
} from "@payback-billing/contracts";
import { RequireUserLevels, RequirePermissions } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { SalesSettingsService } from "./sales-settings.service";

@ApiTags("Sales settings")
@ApiBearerAuth("access-token")
@Controller("settings/sales")
export class SalesSettingsController {
  constructor(private readonly salesSettings: SalesSettingsService) {}

  /**
   * No permission of its own: every sales screen needs the switches to know
   * what to show, whoever is looking at it.
   */
  @Get()
  get(): Promise<ISalesSettings> {
    return this.salesSettings.get();
  }

  /** Admin and platform owner only. */
  @Put()
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN)
  @RequirePermissions({
    resource: EResource.SALES_SETTINGS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Body(new ZodValidationPipe(updateSalesSettingsSchema))
    body: TUpdateSalesSettingsData,
  ): Promise<ISalesSettings> {
    return this.salesSettings.update(body);
  }
}
