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
  EResource,
  EUserLevels,
  businessListQuerySchema,
  querySchema,
  createBusinessSchema,
  updateBusinessSchema,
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
  type TCompanyFieldsData,
  companyFieldsSchema,
} from "@payback-billing/contracts";
import { MaxUserLevel, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { BusinessService } from "./business.service";

@ApiTags("Businesses")
@ApiBearerAuth("access-token")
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
  customDomainDns(): ICustomDomainDns {
    return this.businesses.getCustomDomainDns();
  }

  @Get()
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

  @Get(":id")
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
    action: EPermissionAction.UPDATE,
  })
  deactivate(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.businesses.setActive(id, false);
  }

  @Patch(":id/activate")
  @RequirePermissions({
    resource: EResource.BUSINESS,
    action: EPermissionAction.UPDATE,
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
