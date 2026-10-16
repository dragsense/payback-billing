import { Body, Controller, Get, Put } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  updateInvoiceSettingsSchema,
  type IInvoiceSettings,
  type TUpdateInvoiceSettingsData,
} from "@payback-billing/contracts";
import { RequireUserLevels, RequirePermissions } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { InvoiceSettingsService } from "./invoice-settings.service";

@ApiTags("Invoice settings")
@ApiBearerAuth("access-token")
@Controller("settings/invoice")
export class InvoiceSettingsController {
  constructor(private readonly invoiceSettings: InvoiceSettingsService) {}

  /** Every billing screen needs the defaults, whoever is looking. */
  @Get()
  get(): Promise<IInvoiceSettings> {
    return this.invoiceSettings.get();
  }

  /** Admin and platform owner only. */
  @Put()
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN)
  @RequirePermissions({
    resource: EResource.SALES_SETTINGS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Body(new ZodValidationPipe(updateInvoiceSettingsSchema))
    body: TUpdateInvoiceSettingsData,
  ): Promise<IInvoiceSettings> {
    return this.invoiceSettings.update(body);
  }
}
