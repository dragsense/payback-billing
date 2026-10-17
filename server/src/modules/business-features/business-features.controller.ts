import { Body, Controller, Get, Param, ParseUUIDPipe, Patch } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  updateBusinessFeaturesSchema,
  type IBusinessFeatures,
  type TUpdateBusinessFeaturesData,
} from "@payback-billing/contracts";
import { MaxUserLevel, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { BusinessFeaturesService } from "./business-features.service";

@ApiTags("Business features")
@ApiBearerAuth("access-token")
@Controller("business-features")
// A business's feature overrides are the platform owner's alone.
@MaxUserLevel(EUserLevels.PLATFORM_OWNER)
export class BusinessFeaturesController {
  constructor(private readonly features: BusinessFeaturesService) {}

  @Get(":businessId")
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.READ,
  })
  get(
    @Param("businessId", ParseUUIDPipe) businessId: string,
  ): Promise<IBusinessFeatures> {
    return this.features.get(businessId);
  }

  @Patch(":businessId")
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("businessId", ParseUUIDPipe) businessId: string,
    @Body(new ZodValidationPipe(updateBusinessFeaturesSchema))
    body: TUpdateBusinessFeaturesData,
  ): Promise<IBusinessFeatures> {
    return this.features.update(businessId, body);
  }
}
