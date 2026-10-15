import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  ESubscriptionFeatures,
  updateBusinessThemeSchema,
  type IBusinessPortalBrand,
  type IMessageResponse,
  type TUpdateBusinessThemeData,
} from "@payback-billing/contracts";
import {
  CurrentUser,
  MaxUserLevel,
  Public,
  RequireFeatures,
  RequirePermissions,
} from "../../common/auth";
import type { UserEntity } from "../../common/base";
import { RequestContext } from "../../common/context";
import { ZodValidationPipe } from "../../common/validation";
import { BusinessThemesService } from "./business-themes.service";
import type { BusinessThemeEntity } from "./entities";
import { EUserLevels } from "../../../../contracts/src";

/**
 * A business's portal theme.
 *
 * `@RequireFeatures` stops anyone inside a business whose plan has no
 * customization. The platform owner and the business owner are exempt from
 * that guard, so saving is checked again in the service against the business
 * being themed — whoever is asking.
 */
@ApiTags("Business themes")
@ApiBearerAuth("access-token")
@MaxUserLevel(EUserLevels.SUPER_ADMIN)
@RequireFeatures(ESubscriptionFeatures.CUSTOMIZATION)
@Controller("business-themes")
export class BusinessThemesController {
  constructor(private readonly themes: BusinessThemesService) {}

  /**
   * Public, unauthenticated — the theme of the business the request's host
   * resolved to (`TenantGuard`). Declared before `:businessId` so the literal
   * path is not swallowed by the uuid route.
   */
  @Get("portal")
  @Public()
  portal(): Promise<IBusinessPortalBrand | IMessageResponse> {
    const businessId = RequestContext.get("businessId") ?? null;
    return this.themes.getPortalTheme(businessId);
  }

  @Get(":businessId")
  @RequirePermissions({
    resource: EResource.CUSTOMIZATION,
    action: EPermissionAction.READ,
  })
  get(
    @Param("businessId", ParseUUIDPipe) businessId: string,
    @CurrentUser() user: UserEntity,
  ): Promise<BusinessThemeEntity | IMessageResponse> {
    return this.themes.get(businessId, user);
  }

  @Patch(":businessId")
  @RequirePermissions({
    resource: EResource.CUSTOMIZATION,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("businessId", ParseUUIDPipe) businessId: string,
    @Body(new ZodValidationPipe(updateBusinessThemeSchema))
    body: TUpdateBusinessThemeData,
    @CurrentUser() user: UserEntity,
  ): Promise<IMessageResponse> {
    return this.themes.update(businessId, body, user);
  }

  @Post(":businessId/reset")
  @RequirePermissions({
    resource: EResource.CUSTOMIZATION,
    action: EPermissionAction.UPDATE,
  })
  reset(
    @Param("businessId", ParseUUIDPipe) businessId: string,
    @CurrentUser() user: UserEntity,
  ): Promise<IMessageResponse> {
    return this.themes.reset(businessId, user);
  }
}
