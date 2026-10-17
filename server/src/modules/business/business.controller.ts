import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  EUserLevels,
  businessListQuerySchema,
  querySchema,
  createBusinessSchema,
  updateBusinessSchema,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBusinessListQuery,
  type ICreateBusinessResponse,
  type TCreateBusinessData,
  type TQuery,
  type TUpdateBusinessData,
  type IBusiness,
  type ICompany,
  type ICustomDomainDns,
  type IImpersonationLink,
  type TCompanyFieldsData,
  companyFieldsSchema,
  operatorTwoFactorSchema,
  resetBusinessAdminPasswordSchema,
  updateBusinessAdminSchema,
  type IBusinessAdmin,
  type ITwoFactorStatus,
  type TOperatorTwoFactorData,
  type TResetBusinessAdminPasswordData,
  type TUpdateBusinessAdminData,
} from "@payback-billing/contracts";
import {
  CurrentUser,
  MaxUserLevel,
  RequirePermissions,
  RequireUserLevels,
} from "../../common/auth";
import type { UserEntity } from "../../common/base";
import { ZodValidationPipe } from "../../common/validation";
import { BusinessService } from "./business.service";

@ApiTags("Businesses")
@ApiBearerAuth("access-token")
// Platform owner by default; routes a business owner may call lift it to SUPER_ADMIN.
@MaxUserLevel(EUserLevels.PLATFORM_OWNER)
@Controller("businesses")
export class BusinessController {
  constructor(private readonly businesses: BusinessService) {}

  /**
   * Declared before `:id` so the literal path is not swallowed by the uuid
   * route. No permission beyond being signed in — it is deployment info, not
   * business data.
   */
  @Get("custom-domain-dns")
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.READ,
  })
  customDomainDns(): ICustomDomainDns {
    return this.businesses.getCustomDomainDns();
  }

  @Get()
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(businessListQuerySchema))
    query: TBusinessListQuery,
  ): Promise<IPaginatedResponse<IBusiness>> {
    return this.businesses.list(query);
  }

  /** Declared before `:id`, like `custom-domain-dns` above. */
  @Get("stats")
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(businessListQuerySchema))
    query: TBusinessListQuery,
  ): Promise<IListStats> {
    return this.businesses.stats(query);
  }

  @Get(":id")
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.READ,
  })
  get(
    @Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(querySchema)) query: TQuery,
  ): Promise<IBusiness> {
    return this.businesses.get(id, query);
  }

  /** The business's own company (`business_company`) — null when it has none. */
  @Get(":id/company")
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.READ,
  })
  getCompany(@Param("id", ParseUUIDPipe) id: string): Promise<ICompany | null> {
    return this.businesses.getCompany(id);
  }

  /** Create the company of a business that has none (409 when it has one). */
  @Post(":id/company")
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.UPDATE,
  })
  createCompany(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(companyFieldsSchema)) body: TCompanyFieldsData,
  ): Promise<ICompany> {
    return this.businesses.createCompany(id, body);
  }

  /**
   * Business owner "open business" — login link for their own business's
   * ADMIN. A business owner only, so it lifts the controller's
   * platform-owner ceiling.
   */
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequireUserLevels(EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionExtraAction.IMPERSONATE,
  })
  @Post("impersonate-my-business")
  impersonateMyBusiness(
    @CurrentUser() user: UserEntity,
  ): Promise<IImpersonationLink> {
    return this.businesses.impersonateOwn(user);
  }

  /**
   * "Open business" — login link for that business's ADMIN. The platform
   * owner may open any business; a business owner only one of their own.
   */
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionExtraAction.IMPERSONATE,
  })
  @Post(":id/impersonate")
  impersonate(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: UserEntity,
  ): Promise<IImpersonationLink> {
    return this.businesses.impersonate(id, user);
  }

  /**
   * The business's ADMIN account — the platform owner for any business, a
   * business owner for their own (checked in the service).
   */
  @Get(":id/admin")
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.READ,
  })
  getAdmin(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: UserEntity,
  ): Promise<IBusinessAdmin> {
    return this.businesses.getAdmin(id, user);
  }

  @Patch(":id/admin")
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.UPDATE,
  })
  updateAdmin(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(updateBusinessAdminSchema))
    body: TUpdateBusinessAdminData,
  ): Promise<IBusinessAdmin> {
    return this.businesses.updateAdmin(id, user, body);
  }

  @Post(":id/admin/reset-password")
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.UPDATE,
  })
  resetAdminPassword(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(resetBusinessAdminPasswordSchema))
    body: TResetBusinessAdminPasswordData,
  ): Promise<IMessageResponse> {
    return this.businesses.resetAdminPassword(id, user, body);
  }

  /** Switch one of the admin's two-step methods (email on/off, app off). */
  @Post(":id/admin/two-factor")
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.UPDATE,
  })
  setAdminTwoFactor(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(operatorTwoFactorSchema))
    body: TOperatorTwoFactorData,
  ): Promise<ITwoFactorStatus> {
    return this.businesses.setAdminTwoFactor(id, user, body);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createBusinessSchema))
    body: TCreateBusinessData,
  ): Promise<ICreateBusinessResponse> {
    return this.businesses.create(body);
  }

  @Patch(":id")
  @MaxUserLevel(EUserLevels.SUPER_ADMIN)
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateBusinessSchema))
    body: TUpdateBusinessData,
  ): Promise<IMessageResponse> {
    return this.businesses.update(id, body);
  }

  @Delete(":id")
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businesses.remove(id);
  }

  @Patch(":id/deactivate")
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionExtraAction.DEACTIVATE,
  })
  deactivate(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businesses.setActive(id, false);
  }

  @Patch(":id/activate")
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionExtraAction.ACTIVATE,
  })
  activate(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businesses.setActive(id, true);
  }

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businesses.restore(id);
  }
}
