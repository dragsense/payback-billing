import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  resetCustomizationSectionSchema,
  updateCustomizationSchema,
  type ICustomization,
  type TResetCustomizationSectionData,
  type TUpdateCustomizationData,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { CustomizationService } from "./customization.service";

@ApiTags("Customization")
@ApiBearerAuth("access-token")
@Controller("customization")
export class CustomizationController {
  constructor(private readonly customization: CustomizationService) {}

  @Get(":businessId")
  @RequirePermissions({
    resource: EResource.CUSTOMIZATION,
    action: EPermissionAction.READ,
  })
  get(
    @Param("businessId", ParseUUIDPipe) businessId: string,
  ): Promise<ICustomization> {
    return this.customization.get(businessId);
  }

  @Patch(":businessId")
  @RequirePermissions({
    resource: EResource.CUSTOMIZATION,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("businessId", ParseUUIDPipe) businessId: string,
    @Body(new ZodValidationPipe(updateCustomizationSchema))
    body: TUpdateCustomizationData,
  ): Promise<ICustomization> {
    return this.customization.update(businessId, body);
  }

  @Post(":businessId/reset")
  @RequirePermissions({
    resource: EResource.CUSTOMIZATION,
    action: EPermissionAction.UPDATE,
  })
  reset(
    @Param("businessId", ParseUUIDPipe) businessId: string,
    @Body(new ZodValidationPipe(resetCustomizationSectionSchema))
    body: TResetCustomizationSectionData,
  ): Promise<ICustomization> {
    return this.customization.resetSection(businessId, body.section);
  }
}
