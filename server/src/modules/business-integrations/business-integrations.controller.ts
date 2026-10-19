import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  businessIntegrationListQuerySchema,
  createBusinessIntegrationSchema,
  setBusinessIntegrationTokenSchema,
  updateBusinessIntegrationSchema,
  type IBusinessIntegration,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBusinessIntegrationListQuery,
  type TCreateBusinessIntegrationInput,
  type TCreateBusinessIntegrationResponse,
  type TSetBusinessIntegrationTokenData,
  type TUpdateBusinessIntegrationInput,
} from "@payback-billing/contracts";
import {
  MaxUserLevel,
  RequirePermissions,
  RequireUserLevels,
} from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { BusinessIntegrationsService } from "./business-integrations.service";

@ApiTags("Business Integrations")
@ApiBearerAuth("access-token")
@Controller("business-integrations")
// Platform owner manages; a business owner may only view and edit their own.
@MaxUserLevel(EUserLevels.SUPER_ADMIN)
export class BusinessIntegrationsController {
  constructor(
    private readonly businessIntegrations: BusinessIntegrationsService,
  ) {}

  @Get()
  @RequirePermissions({
    resource: EResource.BUSINESS_INTEGRATIONS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(businessIntegrationListQuerySchema))
    query: TBusinessIntegrationListQuery,
  ): Promise<IPaginatedResponse<IBusinessIntegration>> {
    return this.businessIntegrations.list(query);
  }

  @Post()
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @RequirePermissions({
    resource: EResource.BUSINESS_INTEGRATIONS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createBusinessIntegrationSchema))
    body: TCreateBusinessIntegrationInput,
  ): Promise<TCreateBusinessIntegrationResponse> {
    return this.businessIntegrations.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.BUSINESS_INTEGRATIONS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateBusinessIntegrationSchema))
    body: TUpdateBusinessIntegrationInput,
  ): Promise<IMessageResponse> {
    return this.businessIntegrations.update(id, body);
  }

  /**
   * The live or the sandbox token — never part of the integration form, and
   * the platform owner's alone (not the business's owner).
   */
  @Patch(":id/token")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @RequirePermissions({
    resource: EResource.BUSINESS_INTEGRATIONS,
    action: EPermissionAction.UPDATE,
  })
  setToken(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(setBusinessIntegrationTokenSchema))
    body: TSetBusinessIntegrationTokenData,
  ): Promise<IMessageResponse> {
    return this.businessIntegrations.setToken(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @RequirePermissions({
    resource: EResource.BUSINESS_INTEGRATIONS,
    action: EPermissionAction.DELETE,
  })
  remove(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<IMessageResponse> {
    return this.businessIntegrations.remove(id);
  }

  /** Switching an integration on or off is the platform owner's alone. */
  @Patch(":id/enable")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @RequirePermissions({
    resource: EResource.BUSINESS_INTEGRATIONS,
    action: EPermissionAction.UPDATE,
  })
  enable(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businessIntegrations.setEnabled(id, true);
  }

  @Patch(":id/disable")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @RequirePermissions({
    resource: EResource.BUSINESS_INTEGRATIONS,
    action: EPermissionAction.UPDATE,
  })
  disable(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businessIntegrations.setEnabled(id, false);
  }

  @Patch(":id/restore")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @RequirePermissions({
    resource: EResource.BUSINESS_INTEGRATIONS,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businessIntegrations.restore(id);
  }
}
